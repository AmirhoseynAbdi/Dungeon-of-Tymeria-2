import { Agent } from '../types';
import { INITIAL_STATS } from './characterData';
import { SPELLS } from './spellData';
import { MOB_TEMPLATES } from './mobData';

export const INITIAL_PLAYER: Agent = {
  id: 'player',
  name: 'Valerius',
  type: 'PLAYER',
  role: 'HERO',
  level: 1,
  icon: 'valerius.png',
  locationId: 'crossroads',
  gold: 120,
  power: 20,
  stats: { ...INITIAL_STATS },
  inventory: [
    { itemId: 'weathered_notebook', quantity: 1 },
    { itemId: 'ancient_chronicle', quantity: 1 },
    { itemId: 'potion_heal_minor', quantity: 3 },
    { itemId: 'potion_mana_minor', quantity: 2 },
    { itemId: 'red_herb', quantity: 2 },
    { itemId: 'blue_herb', quantity: 2 },
    { itemId: 'spring_water', quantity: 2 }
  ],
  equipment: {
    mainHand: 'rusty_sword',
    body: 'leather_armor',
    offHand: 'wooden_shield'
  },
  activeBuffs: [],
  knownSpells: [SPELLS.FIRE_BOLT, SPELLS.RAY_OF_FROST, SPELLS.MINOR_HEAL, SPELLS.MAGIC_MISSILE],
  knownAbilities: ['quick_slash', 'shield_bash', 'second_wind'],
  resistances: [],
  weaknesses: [],
  factions: ['ADVENTURERS', 'KINGDOM'],
  relationships: [],
  questIds: []
};

export const NPC_ORC_GRUNT: Agent = {
  ...MOB_TEMPLATES['mob_orc_raider'],
  id: 'npc_orc_grunt',
  name: 'Orc Vanguard'
};

export const BOSS_WARLORD: Agent = {
  id: 'boss_warlord',
  name: 'Warlord Grok',
  type: 'MONSTER',
  role: 'BOSS',
  level: 5,
  icon: 'orc_warlord.png',
  locationId: 'obsidian_gate',
  gold: 300,
  power: 55,
  stats: {
    name: 'Warlord Grok',
    class: 'Warlord',
    level: 5,
    hp: 58, maxHp: 58,
    mana: 20, maxMana: 20,
    stamina: 20, maxStamina: 20,
    concentration: 1, maxConcentration: 1,
    ac: 14,
    xp: 300, maxXp: 500,
    str: 15, dex: 12, con: 14, int: 10, wis: 12, cha: 14
  },
  inventory: [
    { itemId: 'boss_trophy', quantity: 1 },
    { itemId: 'iron_greatsword', quantity: 1 },
    { itemId: 'potion_heal', quantity: 2 }
  ],
  equipment: {
    mainHand: 'iron_greatsword',
    body: 'leather_armor'
  },
  activeBuffs: [],
  knownSpells: [],
  knownAbilities: ['heavy_blow', 'cleave'],
  resistances: ['fire', 'poison'],
  weaknesses: ['radiant'],
  factions: ['HORDE'],
  relationships: [],
  questIds: [],
  variables: {
    relation: -75,
    trust: 0,
    fear: 5,
    debt: 0,
    mood: 'hostile',
    timesMet: 0,
    respectForHero: 0,
  },
};

export const NPC_KING_ALARIC: Agent = {
  id: 'npc_king_alaric',
  name: 'High King Alaric',
  type: 'NPC',
  role: 'LEADER',
  level: 6,
  icon: 'king_alaric.png',
  locationId: 'alerion',
  gold: 800,
  power: 60,
  stats: {
    name: 'High King Alaric',
    class: 'Monarch',
    level: 6,
    hp: 75, maxHp: 75,
    mana: 30, maxMana: 30,
    stamina: 20, maxStamina: 20,
    concentration: 1, maxConcentration: 1,
    ac: 15,
    xp: 250, maxXp: 500,
    str: 15, dex: 12, con: 15, int: 14, wis: 14, cha: 18
  },
  inventory: [
    { itemId: 'potion_heal_greater', quantity: 2 },
    { itemId: 'iron_greatsword', quantity: 1 }
  ],
  equipment: {
    mainHand: 'iron_greatsword'
  },
  activeBuffs: [],
  knownSpells: [SPELLS.SHIELD_OF_FAITH],
  knownAbilities: ['heavy_blow'],
  resistances: ['radiant'],
  weaknesses: [],
  factions: ['KINGDOM'],
  relationships: [],
  questIds: [],
  variables: {
    relation: 18,
    trust: 25,
    fear: 0,
    debt: 0,
    mood: 'measured',
    timesMet: 0,
    royalFavor: 1,
  },
};

const spawnCardMob = (templateId: string, instanceId: string, locationId: string, customName?: string): Agent => {
  const base = MOB_TEMPLATES[templateId] || MOB_TEMPLATES['mob_goblin_scavenger'];
  return {
    ...base,
    id: instanceId,
    name: customName || base.name,
    locationId,
    stats: { ...base.stats, name: customName || base.name },
    inventory: base.inventory.map(i => ({ ...i })),
    equipment: { ...base.equipment },
    activeBuffs: []
  };
};

export const INITIAL_AGENTS: Record<string, Agent> = {
  'player': INITIAL_PLAYER,
  'boss_warlord': BOSS_WARLORD,
  'npc_king_alaric': NPC_KING_ALARIC,

  // --- CITIES ---
  'city_ironhold': {
    id: 'city_ironhold',
    name: 'Ironhold Citadel',
    type: 'CITY',
    role: 'LEADER',
    level: 8,
    icon: 'crest_ironhold.png',
    locationId: 'ironhold',
    gold: 1500,
    power: 90,
    stats: {
      name: 'Ironhold Citadel', class: 'Fortress', level: 8,
      hp: 250, maxHp: 250, mana: 0, maxMana: 0, stamina: 50, maxStamina: 50,
      concentration: 1, maxConcentration: 1, ac: 18, xp: 0, maxXp: 1000,
      str: 20, dex: 8, con: 20, int: 12, wis: 14, cha: 14
    },
    inventory: [
      { itemId: 'iron_ingot', quantity: 15 },
      { itemId: 'obsidian_shard', quantity: 6 },
      { itemId: 'timber_log', quantity: 6 },
      { itemId: 'dwarven_ale', quantity: 8 },
      { itemId: 'warhammer', quantity: 2 },
      { itemId: 'iron_greatsword', quantity: 2 },
      { itemId: 'wooden_shield', quantity: 4 },
      { itemId: 'leather_armor', quantity: 4 }
    ],
    equipment: {},
    activeBuffs: [],
    knownSpells: [],
    knownAbilities: [],
    resistances: ['physical'],
    weaknesses: [],
    factions: ['DWARVES', 'KINGDOM'],
    relationships: [],
    questIds: [],
    tradeConfig: { buys: ['RESOURCE', 'CONSUMABLE', 'WEAPON', 'ARMOR'], sells: ['RESOURCE', 'LUXURY', 'WEAPON', 'ARMOR'] }
  },
  'city_alerion': {
    id: 'city_alerion',
    name: 'Royal City of Alerion',
    type: 'CITY',
    role: 'LEADER',
    level: 8,
    icon: 'crest_alerion.png',
    locationId: 'alerion',
    gold: 2000,
    power: 95,
    stats: {
      name: 'Royal City of Alerion', class: 'Capital', level: 8,
      hp: 250, maxHp: 250, mana: 50, maxMana: 50, stamina: 50, maxStamina: 50,
      concentration: 1, maxConcentration: 1, ac: 17, xp: 0, maxXp: 1000,
      str: 18, dex: 12, con: 20, int: 16, wis: 16, cha: 18
    },
    inventory: [
      { itemId: 'grain', quantity: 25 },
      { itemId: 'potion_heal_minor', quantity: 8 },
      { itemId: 'potion_heal', quantity: 4 },
      { itemId: 'rusty_sword', quantity: 3 },
      { itemId: 'shortbow', quantity: 3 }
    ],
    equipment: {},
    activeBuffs: [],
    knownSpells: [],
    knownAbilities: [],
    resistances: [],
    weaknesses: [],
    factions: ['KINGDOM'],
    relationships: [],
    questIds: [],
    tradeConfig: { buys: ['RESOURCE', 'LUXURY', 'QUEST', 'WEAPON', 'ARMOR'], sells: ['CONSUMABLE', 'RESOURCE', 'WEAPON', 'ARMOR'] }
  },
  'city_eldoria': {
    id: 'city_eldoria',
    name: 'Sanctuary of Eldoria',
    type: 'CITY',
    role: 'LEADER',
    level: 8,
    icon: 'crest_eldoria.png',
    locationId: 'eldoria',
    gold: 1600,
    power: 85,
    stats: {
      name: 'Sanctuary of Eldoria', class: 'Sanctuary', level: 8,
      hp: 220, maxHp: 220, mana: 100, maxMana: 100, stamina: 40, maxStamina: 40,
      concentration: 1, maxConcentration: 1, ac: 17, xp: 0, maxXp: 1000,
      str: 14, dex: 18, con: 16, int: 20, wis: 20, cha: 18
    },
    inventory: [
      { itemId: 'elven_silk', quantity: 6 },
      { itemId: 'mana_crystal', quantity: 5 },
      { itemId: 'moon_petal', quantity: 8 },
      { itemId: 'potion_mana_minor', quantity: 8 },
      { itemId: 'potion_mana', quantity: 4 }
    ],
    equipment: {},
    activeBuffs: [],
    knownSpells: [],
    knownAbilities: [],
    resistances: ['fire', 'cold', 'lightning'],
    weaknesses: [],
    factions: ['ELVES'],
    relationships: [],
    questIds: [],
    tradeConfig: { buys: ['RESOURCE', 'LUXURY', 'CONSUMABLE'], sells: ['RESOURCE', 'LUXURY', 'CONSUMABLE'] }
  },

  // --- NPCS & MERCHANTS ---
  'npc_merchant_eldric': {
    id: 'npc_merchant_eldric',
    name: 'Merchant Eldric',
    type: 'NPC',
    role: 'MERCHANT',
    level: 3,
    icon: 'npc_eldric.png',
    locationId: 'crossroads',
    gold: 450,
    power: 18,
    stats: {
      name: 'Merchant Eldric', class: 'Trader', level: 3,
      hp: 28, maxHp: 28, mana: 10, maxMana: 10, stamina: 12, maxStamina: 12,
      concentration: 1, maxConcentration: 1, ac: 12, xp: 50, maxXp: 100,
      str: 11, dex: 12, con: 12, int: 15, wis: 12, cha: 16
    },
    inventory: [
      { itemId: 'potion_heal_minor', quantity: 6 },
      { itemId: 'potion_mana_minor', quantity: 5 },
      { itemId: 'potion_strength', quantity: 2 },
      { itemId: 'timber_log', quantity: 5 },
      { itemId: 'iron_ingot', quantity: 4 },
      { itemId: 'grain', quantity: 6 },
      { itemId: 'fresh_fish', quantity: 4 },
      { itemId: 'iron_greatsword', quantity: 1 },
      { itemId: 'warhammer', quantity: 1 },
      { itemId: 'shortbow', quantity: 2 },
      { itemId: 'leather_armor', quantity: 2 }
    ],
    equipment: { mainHand: 'dagger', body: 'leather_armor' },
    activeBuffs: [],
    knownSpells: [],
    knownAbilities: ['quick_slash'],
    resistances: [],
    weaknesses: [],
    factions: ['MERCHANTS', 'KINGDOM'],
    relationships: [],
    questIds: [],
    tradeConfig: { buys: ['RESOURCE', 'CONSUMABLE', 'WEAPON', 'ARMOR', 'QUEST', 'LUXURY'], sells: ['CONSUMABLE', 'WEAPON', 'ARMOR', 'RESOURCE'] },
    dialogues: [
      'Finest wares in the realm—care to trade?',
      'Bandits have made the Highhaven roads perilous, so steel and healing draughts are in high demand.',
      'Bring me iron ore or fresh timber and I will pay honest coin.'
    ],
    variables: {
      relation: 12,
      trust: 22,
      fear: 5,
      debt: 0,
      mood: 'eager',
      timesMet: 0,
      favorsOwed: 0,
      vipAccess: false,
    }
  },
  'npc_alchemist_elara': {
    id: 'npc_alchemist_elara',
    name: 'Alchemist Elara',
    type: 'NPC',
    role: 'ALCHEMIST',
    level: 4,
    icon: 'npc_elara.png',
    locationId: 'crossroads',
    gold: 380,
    power: 24,
    stats: {
      name: 'Alchemist Elara', class: 'Apothecary', level: 4,
      hp: 30, maxHp: 30, mana: 35, maxMana: 35, stamina: 10, maxStamina: 10,
      concentration: 1, maxConcentration: 1, ac: 12, xp: 75, maxXp: 100,
      str: 9, dex: 13, con: 12, int: 15, wis: 14, cha: 15
    },
    inventory: [
      { itemId: 'red_herb', quantity: 8 },
      { itemId: 'blue_herb', quantity: 8 },
      { itemId: 'moon_petal', quantity: 3 },
      { itemId: 'spring_water', quantity: 6 },
      { itemId: 'potion_heal', quantity: 4 },
      { itemId: 'potion_mana', quantity: 4 },
      { itemId: 'alchemist_fire', quantity: 3 },
      { itemId: 'acid_vial', quantity: 3 }
    ],
    equipment: { mainHand: 'dagger' },
    activeBuffs: [],
    knownSpells: [SPELLS.MINOR_HEAL, SPELLS.FIRE_BOLT],
    knownAbilities: [],
    resistances: ['poison', 'fire'],
    weaknesses: [],
    factions: ['MAGES', 'MERCHANTS'],
    relationships: [],
    questIds: [],
    tradeConfig: { buys: ['RESOURCE', 'CONSUMABLE'], sells: ['RESOURCE', 'CONSUMABLE'] },
    dialogues: [
      'Potions, elixirs, and rare reagents—what do you seek?',
      'Bloodroot and spring water mend flesh, while moonbell restores arcane focus.',
      'Feel free to use my alembic if you have gathered fresh herbs.'
    ],
    variables: {
      relation: 10,
      trust: 20,
      fear: 5,
      debt: 0,
      mood: 'calm',
      timesMet: 0,
      notesShared: 0,
      secretFormula: false,
    }
  },
  'npc_guard_gorim': {
    id: 'npc_guard_gorim',
    name: 'Captain Gorim',
    type: 'NPC',
    role: 'GUARD',
    level: 4,
    icon: 'npc_gorim.png',
    locationId: 'ironhold',
    gold: 110,
    power: 32,
    stats: {
      name: 'Captain Gorim', class: 'Sentinel', level: 4,
      hp: 45, maxHp: 45, mana: 0, maxMana: 0, stamina: 16, maxStamina: 16,
      concentration: 1, maxConcentration: 1, ac: 15, xp: 90, maxXp: 100,
      str: 14, dex: 11, con: 14, int: 10, wis: 12, cha: 12
    },
    inventory: [
      { itemId: 'potion_heal', quantity: 2 },
      { itemId: 'dwarven_ale', quantity: 2 }
    ],
    equipment: { mainHand: 'warhammer', offHand: 'wooden_shield', body: 'leather_armor' },
    activeBuffs: [],
    knownSpells: [],
    knownAbilities: ['heavy_blow', 'shield_bash'],
    resistances: [],
    weaknesses: [],
    factions: ['DWARVES', 'KINGDOM'],
    relationships: [],
    questIds: [],
    dialogues: [
      'Halt, traveler! State your business at the gates of Ironhold.',
      'Orc raiders from Frostwind Pass have been testing our outer patrols.',
      'Keep your blade sheathed inside the citadel walls and we will have no trouble.'
    ],
    variables: {
      relation: 5,
      trust: 15,
      fear: 0,
      debt: 0,
      mood: 'vigilant',
      timesMet: 0,
      patrolPass: false,
      bribesTaken: 0,
    }
  },
  'npc_trader_silas': {
    id: 'npc_trader_silas',
    name: 'Silas the Broker',
    type: 'NPC',
    role: 'MERCHANT',
    level: 4,
    icon: 'npc_silas.png',
    locationId: 'alerion',
    gold: 600,
    power: 22,
    stats: {
      name: 'Silas the Broker', class: 'Merchant', level: 4,
      hp: 30, maxHp: 30, mana: 15, maxMana: 15, stamina: 12, maxStamina: 12,
      concentration: 1, maxConcentration: 1, ac: 12, xp: 60, maxXp: 100,
      str: 10, dex: 13, con: 12, int: 14, wis: 12, cha: 17
    },
    inventory: [
      { itemId: 'elven_silk', quantity: 4 },
      { itemId: 'dwarven_ale', quantity: 5 },
      { itemId: 'mana_crystal', quantity: 2 },
      { itemId: 'timber_log', quantity: 4 },
      { itemId: 'potion_stoneskin', quantity: 3 },
      { itemId: 'potion_speed', quantity: 3 },
      { itemId: 'holy_water', quantity: 3 }
    ],
    equipment: { mainHand: 'dagger', body: 'leather_armor' },
    activeBuffs: [],
    knownSpells: [],
    knownAbilities: ['quick_slash'],
    resistances: [],
    weaknesses: [],
    factions: ['MERCHANTS'],
    relationships: [],
    questIds: [],
    tradeConfig: { buys: ['LUXURY', 'RESOURCE', 'QUEST', 'WEAPON', 'ARMOR'], sells: ['LUXURY', 'CONSUMABLE', 'WEAPON'] },
    dialogues: [
      'Everything in Alerion has a price—from desert silk to royal secrets.',
      'Timber is scarce under the scorching sun; bring me logs from Whispering Woods for a handsome margin.',
      'Care to inspect my private caravan stock?'
    ],
    variables: {
      relation: 8,
      trust: 15,
      fear: 5,
      debt: 0,
      mood: 'measured',
      timesMet: 0,
      favorsOwed: 0,
      blackMarketAccess: false,
    }
  },

  // --- WORLD FACILITIES & LANDMARKS ---
  'fac_temple_sun': {
    id: 'fac_temple_sun',
    name: 'Shrine of the Sun',
    type: 'NPC',
    role: 'TEMPLE',
    level: 1,
    icon: 'temple_sun.png',
    locationId: 'crossroads',
    gold: 0,
    power: 10,
    stats: {
      name: 'Shrine of the Sun', class: 'Sanctuary', level: 1,
      hp: 500, maxHp: 500, mana: 100, maxMana: 100, stamina: 0, maxStamina: 0,
      concentration: 1, maxConcentration: 1, ac: 25, xp: 0, maxXp: 100,
      str: 10, dex: 10, con: 20, int: 16, wis: 20, cha: 16
    },
    inventory: [],
    equipment: {},
    activeBuffs: [],
    knownSpells: [],
    knownAbilities: [],
    resistances: [],
    weaknesses: [],
    factions: ['KINGDOM'],
    relationships: [],
    questIds: [],
    dialogues: [
      'Warm golden light radiates from the ancient stone altar.',
      'Wayfarers who kneel here find their wounds mended and their spirits steadied.',
      'Faint sun-runes hum along the weathered pillars, warding the crossroads.'
    ]
  },
  'fac_deep_mine': {
    id: 'fac_deep_mine',
    name: 'Ironhold Deep Vein',
    type: 'RESOURCE_NPC',
    role: 'MINE',
    level: 1,
    icon: 'mine_entrance.png',
    locationId: 'miners_path',
    gold: 0,
    power: 10,
    stats: {
      name: 'Ironhold Deep Vein', class: 'Resource', level: 1,
      hp: 500, maxHp: 500, mana: 0, maxMana: 0, stamina: 0, maxStamina: 0,
      concentration: 1, maxConcentration: 1, ac: 25, xp: 0, maxXp: 100,
      str: 20, dex: 10, con: 20, int: 10, wis: 10, cha: 10
    },
    inventory: [],
    equipment: {},
    activeBuffs: [],
    knownSpells: [],
    knownAbilities: [],
    resistances: [],
    weaknesses: [],
    factions: ['DWARVES'],
    relationships: [],
    questIds: [],
    resourceConfig: {
      yieldItems: ['iron_ingot', 'obsidian_shard'],
      minAmount: 1,
      maxAmount: 3,
      cooldownTurns: 1,
      scalingStat: 'str',
      gatherLabel: 'Mine Ore'
    }
  },
  'fac_imperial_farm': {
    id: 'fac_imperial_farm',
    name: 'Golden Harveststead',
    type: 'RESOURCE_NPC',
    role: 'FARM',
    level: 1,
    icon: 'farm_barn.png',
    locationId: 'farm_fields',
    gold: 0,
    power: 10,
    stats: {
      name: 'Golden Harveststead', class: 'Resource', level: 1,
      hp: 500, maxHp: 500, mana: 0, maxMana: 0, stamina: 0, maxStamina: 0,
      concentration: 1, maxConcentration: 1, ac: 25, xp: 0, maxXp: 100,
      str: 10, dex: 10, con: 20, int: 10, wis: 14, cha: 10
    },
    inventory: [],
    equipment: {},
    activeBuffs: [],
    knownSpells: [],
    knownAbilities: [],
    resistances: [],
    weaknesses: [],
    factions: ['KINGDOM'],
    relationships: [],
    questIds: [],
    resourceConfig: {
      yieldItems: ['grain', 'red_herb', 'blue_herb'],
      minAmount: 2,
      maxAmount: 4,
      cooldownTurns: 1,
      scalingStat: 'str',
      gatherLabel: 'Harvest Crops & Herbs'
    }
  },
  'fac_woodcutting_station': {
    id: 'fac_woodcutting_station',
    name: 'Whispering Timber Camp',
    type: 'RESOURCE_NPC',
    role: 'NONE',
    level: 1,
    icon: 'woodcutting.png',
    locationId: 'whispering_woods',
    gold: 0,
    power: 10,
    stats: {
      name: 'Whispering Timber Camp', class: 'Resource', level: 1,
      hp: 500, maxHp: 500, mana: 0, maxMana: 0, stamina: 0, maxStamina: 0,
      concentration: 1, maxConcentration: 1, ac: 25, xp: 0, maxXp: 100,
      str: 14, dex: 10, con: 20, int: 10, wis: 12, cha: 10
    },
    inventory: [],
    equipment: {},
    activeBuffs: [],
    knownSpells: [],
    knownAbilities: [],
    resistances: [],
    weaknesses: [],
    factions: ['ELVES'],
    relationships: [],
    questIds: [],
    resourceConfig: {
      yieldItems: ['timber_log', 'moon_petal'],
      minAmount: 1,
      maxAmount: 3,
      cooldownTurns: 1,
      scalingStat: 'str',
      gatherLabel: 'Chop Timber'
    }
  },
  'fac_fishing_pond': {
    id: 'fac_fishing_pond',
    name: 'Silverlake Fishing Weir',
    type: 'RESOURCE_NPC',
    role: 'NONE',
    level: 1,
    icon: 'fishing.png',
    locationId: 'silverlake',
    gold: 0,
    power: 10,
    stats: {
      name: 'Silverlake Fishing Weir', class: 'Resource', level: 1,
      hp: 500, maxHp: 500, mana: 0, maxMana: 0, stamina: 0, maxStamina: 0,
      concentration: 1, maxConcentration: 1, ac: 25, xp: 0, maxXp: 100,
      str: 10, dex: 14, con: 18, int: 10, wis: 14, cha: 10
    },
    inventory: [],
    equipment: {},
    activeBuffs: [],
    knownSpells: [],
    knownAbilities: [],
    resistances: [],
    weaknesses: [],
    factions: ['NEUTRAL'],
    relationships: [],
    questIds: [],
    resourceConfig: {
      yieldItems: ['fresh_fish', 'spring_water'],
      minAmount: 1,
      maxAmount: 3,
      cooldownTurns: 1,
      scalingStat: 'str',
      gatherLabel: 'Cast Line & Catch'
    }
  },
  'fac_arcane_tower': {
    id: 'fac_arcane_tower',
    name: 'Starlight Spire',
    type: 'NPC',
    role: 'TOWER',
    level: 1,
    icon: 'tower_magic.png',
    locationId: 'eldoria',
    gold: 0,
    power: 20,
    stats: {
      name: 'Starlight Spire', class: 'Sanctum', level: 1,
      hp: 500, maxHp: 500, mana: 200, maxMana: 200, stamina: 0, maxStamina: 0,
      concentration: 1, maxConcentration: 1, ac: 25, xp: 0, maxXp: 100,
      str: 10, dex: 10, con: 20, int: 20, wis: 20, cha: 16
    },
    inventory: [],
    equipment: {},
    activeBuffs: [],
    knownSpells: [],
    knownAbilities: [],
    resistances: [],
    weaknesses: [],
    factions: ['MAGES', 'ELVES'],
    relationships: [],
    questIds: [],
    dialogues: [
      'Ancient grimoires and celestial charts hum with ley-line energy inside the spire.',
      'Those who study the star-scrolls here awaken deeper arcane mastery.',
      'Beyond the northern ridge lies the Obsidian Gate—prepare well before marching there.'
    ]
  },

  // --- SEEDED MONSTER CARDS ACROSS EVERY LOCATION ---
  'mob_crossroads_goblin': spawnCardMob('mob_goblin_scavenger', 'mob_crossroads_goblin', 'crossroads', 'Roadside Goblin Raider'),
  'mob_crossroads_bandit': spawnCardMob('mob_bandit_cutthroat', 'mob_crossroads_bandit', 'crossroads', 'Crossroads Cutthroat'),
  'mob_miners_goblin': spawnCardMob('mob_goblin_scavenger', 'mob_miners_goblin', 'miners_path', 'Mine-Shaft Goblin'),
  'mob_miners_wolf': spawnCardMob('mob_wolf', 'mob_miners_wolf', 'miners_path', 'Crag Timber Wolf'),
  'mob_farm_bandit': spawnCardMob('mob_bandit_cutthroat', 'mob_farm_bandit', 'farm_fields', 'Grain-Thief Outlaw'),
  'mob_farm_goblin': spawnCardMob('mob_goblin_scavenger', 'mob_farm_goblin', 'farm_fields', 'Field Scavenger'),
  'mob_woods_wolf': spawnCardMob('mob_wolf', 'mob_woods_wolf', 'whispering_woods', 'Alpha Dire Wolf'),
  'mob_woods_goblin': spawnCardMob('mob_goblin_scavenger', 'mob_woods_goblin', 'whispering_woods', 'Bramble Goblin'),
  'mob_lake_specter': spawnCardMob('mob_specter', 'mob_lake_specter', 'silverlake', 'Silverlake Wraith'),
  'mob_lake_bandit': spawnCardMob('mob_bandit_cutthroat', 'mob_lake_bandit', 'silverlake', 'River Marauder'),
  'mob_highpass_orc': spawnCardMob('mob_orc_raider', 'mob_highpass_orc', 'highpass', 'Highpass Orc Raider'),
  'mob_highpass_wolf': spawnCardMob('mob_wolf', 'mob_highpass_wolf', 'highpass', 'Frost-Pelt Wolf'),
  'mob_cavern_crawler_1': spawnCardMob('mob_cavern_crawler', 'mob_cavern_crawler_1', 'obsidian_gate', 'Cavern Crawler'),
  'mob_oakhaven_bandit': spawnCardMob('mob_bandit_cutthroat', 'mob_oakhaven_bandit', 'oakhaven_town', 'Alleyway Cutthroat'),
  'mob_millbrook_bandit': spawnCardMob('mob_bandit_cutthroat', 'mob_millbrook_bandit', 'millbrook_town', 'Millbrook Highwayman'),

  // --- NEW CITY & TOWN HUBS AND NPCS ---
  'city_highhaven': {
    id: 'city_highhaven',
    name: 'Highhaven Grand Bazaar',
    type: 'CITY',
    role: 'LEADER',
    level: 8,
    icon: 'crest_alerion.png',
    locationId: 'highhaven_city',
    gold: 2400,
    power: 95,
    stats: {
      name: 'Highhaven Grand Bazaar', class: 'Royal Capital', level: 8,
      hp: 260, maxHp: 260, mana: 60, maxMana: 60, stamina: 50, maxStamina: 50,
      concentration: 1, maxConcentration: 1, ac: 18, xp: 0, maxXp: 1000,
      str: 18, dex: 14, con: 20, int: 16, wis: 16, cha: 18
    },
    inventory: [
      { itemId: 'iron_greatsword', quantity: 3 },
      { itemId: 'warhammer', quantity: 3 },
      { itemId: 'leather_armor', quantity: 4 },
      { itemId: 'potion_heal', quantity: 6 },
      { itemId: 'potion_mana', quantity: 6 },
      { itemId: 'elven_silk', quantity: 4 }
    ],
    equipment: {},
    activeBuffs: [],
    knownSpells: [],
    knownAbilities: [],
    resistances: [],
    weaknesses: [],
    factions: ['KINGDOM'],
    relationships: [],
    questIds: [],
    tradeConfig: { buys: ['RESOURCE', 'LUXURY', 'QUEST', 'WEAPON', 'ARMOR'], sells: ['CONSUMABLE', 'RESOURCE', 'WEAPON', 'ARMOR', 'LUXURY'] }
  },
  'town_oakhaven': {
    id: 'town_oakhaven',
    name: 'Oakhaven Market Square',
    type: 'CITY',
    role: 'MERCHANT',
    level: 4,
    icon: 'npc_eldric.png',
    locationId: 'oakhaven_town',
    gold: 950,
    power: 45,
    stats: {
      name: 'Oakhaven Market Square', class: 'Market Town', level: 4,
      hp: 140, maxHp: 140, mana: 20, maxMana: 20, stamina: 30, maxStamina: 30,
      concentration: 1, maxConcentration: 1, ac: 15, xp: 0, maxXp: 500,
      str: 14, dex: 14, con: 16, int: 14, wis: 14, cha: 16
    },
    inventory: [
      { itemId: 'grain', quantity: 15 },
      { itemId: 'dwarven_ale', quantity: 10 },
      { itemId: 'potion_heal_minor', quantity: 8 },
      { itemId: 'shortbow', quantity: 2 },
      { itemId: 'wooden_shield', quantity: 3 }
    ],
    equipment: {},
    activeBuffs: [],
    knownSpells: [],
    knownAbilities: [],
    resistances: [],
    weaknesses: [],
    factions: ['KINGDOM', 'MERCHANTS'],
    relationships: [],
    questIds: [],
    tradeConfig: { buys: ['RESOURCE', 'CONSUMABLE', 'WEAPON', 'ARMOR'], sells: ['CONSUMABLE', 'RESOURCE', 'WEAPON', 'ARMOR'] }
  },
  'town_millbrook': {
    id: 'town_millbrook',
    name: 'Millbrook Trading Post',
    type: 'CITY',
    role: 'MERCHANT',
    level: 4,
    icon: 'farm_barn.png',
    locationId: 'millbrook_town',
    gold: 820,
    power: 40,
    stats: {
      name: 'Millbrook Trading Post', class: 'River Town', level: 4,
      hp: 130, maxHp: 130, mana: 20, maxMana: 20, stamina: 30, maxStamina: 30,
      concentration: 1, maxConcentration: 1, ac: 14, xp: 0, maxXp: 500,
      str: 13, dex: 14, con: 15, int: 14, wis: 15, cha: 15
    },
    inventory: [
      { itemId: 'grain', quantity: 20 },
      { itemId: 'red_herb', quantity: 10 },
      { itemId: 'blue_herb', quantity: 10 },
      { itemId: 'spring_water', quantity: 10 },
      { itemId: 'potion_heal_minor', quantity: 6 }
    ],
    equipment: {},
    activeBuffs: [],
    knownSpells: [],
    knownAbilities: [],
    resistances: [],
    weaknesses: [],
    factions: ['KINGDOM'],
    relationships: [],
    questIds: [],
    tradeConfig: { buys: ['RESOURCE', 'CONSUMABLE'], sells: ['RESOURCE', 'CONSUMABLE'] }
  },
  'npc_innkeeper_bram': {
    id: 'npc_innkeeper_bram',
    name: 'Innkeeper Bram',
    type: 'NPC',
    role: 'MERCHANT',
    level: 3,
    icon: 'npc_eldric.png',
    locationId: 'oakhaven_town',
    gold: 400,
    power: 20,
    stats: {
      name: 'Innkeeper Bram', class: 'Tavern Keeper', level: 3,
      hp: 30, maxHp: 30, mana: 10, maxMana: 10, stamina: 14, maxStamina: 14,
      concentration: 1, maxConcentration: 1, ac: 12, xp: 50, maxXp: 100,
      str: 12, dex: 12, con: 13, int: 13, wis: 12, cha: 16
    },
    inventory: [
      { itemId: 'dwarven_ale', quantity: 12 },
      { itemId: 'potion_heal_minor', quantity: 6 },
      { itemId: 'grain', quantity: 8 },
      { itemId: 'fresh_fish', quantity: 6 },
      { itemId: 'timber_log', quantity: 4 }
    ],
    equipment: { mainHand: 'dagger' },
    activeBuffs: [],
    knownSpells: [],
    knownAbilities: ['quick_slash'],
    resistances: [],
    weaknesses: [],
    factions: ['MERCHANTS', 'KINGDOM'],
    relationships: [],
    questIds: [],
    tradeConfig: { buys: ['RESOURCE', 'CONSUMABLE', 'LUXURY'], sells: ['CONSUMABLE', 'LUXURY', 'RESOURCE'] },
    dialogues: [
      'Pull up a stool by the hearth! Cold Dwarven Ale and fresh river trout on tap.',
      'Travelers from Whispering Woods say the wolves have grown bold since the raiders stirred.',
      'If you have spare grain or fish, I am buying for the tavern kitchen.'
    ]
  },
  'npc_watch_captain_varn': {
    id: 'npc_watch_captain_varn',
    name: 'Watch Captain Varn',
    type: 'NPC',
    role: 'GUARD',
    level: 5,
    icon: 'npc_gorim.png',
    locationId: 'highhaven_city',
    gold: 180,
    power: 38,
    stats: {
      name: 'Watch Captain Varn', class: 'Royal Watch', level: 5,
      hp: 50, maxHp: 50, mana: 10, maxMana: 10, stamina: 18, maxStamina: 18,
      concentration: 1, maxConcentration: 1, ac: 15, xp: 100, maxXp: 150,
      str: 15, dex: 12, con: 14, int: 12, wis: 12, cha: 15
    },
    inventory: [
      { itemId: 'potion_heal', quantity: 3 },
      { itemId: 'iron_greatsword', quantity: 1 }
    ],
    equipment: { mainHand: 'iron_greatsword', body: 'leather_armor' },
    activeBuffs: [],
    knownSpells: [],
    knownAbilities: ['heavy_blow', 'power_strike'],
    resistances: [],
    weaknesses: [],
    factions: ['KINGDOM'],
    relationships: [],
    questIds: [],
    dialogues: [
      'Halt! The Royal Watch keeps strict order inside Highhaven Crown City.',
      'Reports from the northern border speak of Warlord Grok massing forces at the Obsidian Gate.',
      'Prove yourself an ally of the Crown and these gates will always stand open to you.'
    ]
  }
};
