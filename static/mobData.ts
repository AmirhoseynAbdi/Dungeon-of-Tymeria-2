import { Agent } from '../types';
import { SPELLS } from './spellData';

export const MOB_TEMPLATES: Record<string, Agent> = {
  'mob_goblin_scavenger': {
    id: 'mob_goblin_scavenger',
    name: 'Goblin Raider',
    type: 'MONSTER',
    role: 'NONE',
    level: 1,
    icon: 'goblin.png',
    locationId: 'crossroads',
    gold: 14,
    power: 10,
    stats: {
      name: 'Goblin Raider',
      class: 'Scavenger',
      level: 1,
      hp: 14, maxHp: 14,
      mana: 0, maxMana: 0,
      stamina: 8, maxStamina: 8,
      concentration: 1, maxConcentration: 1,
      ac: 11,
      xp: 45, maxXp: 100,
      str: 9, dex: 12, con: 10, int: 8, wis: 8, cha: 6
    },
    inventory: [
      { itemId: 'goblin_ear', quantity: 1 }
    ],
    lootTable: [
      { itemId: 'goblin_ear', dropChance: 100, minQuantity: 1, maxQuantity: 2 },
      { itemId: 'potion_heal_minor', dropChance: 40, minQuantity: 1, maxQuantity: 1 },
      { itemId: 'dagger', dropChance: 20, minQuantity: 1, maxQuantity: 1 }
    ],
    behaviorProfile: {
      aggression: 'AMBUSH',
      combatTactic: 'EXECUTIONER',
      fleeThresholdPct: 25,
      preferWeakestTarget: true,
      preferSpellcasting: false,
      loreNotes: 'Cowardly scavengers that ambush lone travelers along the crossroads and target wounded prey.'
    },
    equipment: { mainHand: 'dagger' },
    activeBuffs: [],
    knownSpells: [],
    knownAbilities: ['quick_slash'],
    resistances: [],
    weaknesses: ['fire'],
    factions: ['HORDE'],
    relationships: [],
    questIds: []
  },
  'mob_wolf': {
    id: 'mob_wolf',
    name: 'Dire Timber Wolf',
    type: 'MONSTER',
    role: 'NONE',
    level: 1,
    icon: 'wolf.png',
    locationId: 'whispering_woods',
    gold: 8,
    power: 12,
    stats: {
      name: 'Dire Timber Wolf',
      class: 'Beast',
      level: 1,
      hp: 16, maxHp: 16,
      mana: 0, maxMana: 0,
      stamina: 10, maxStamina: 10,
      concentration: 1, maxConcentration: 1,
      ac: 12,
      xp: 50, maxXp: 100,
      str: 11, dex: 13, con: 11, int: 4, wis: 10, cha: 6
    },
    inventory: [
      { itemId: 'wolf_pelt', quantity: 1 }
    ],
    lootTable: [
      { itemId: 'wolf_pelt', dropChance: 90, minQuantity: 1, maxQuantity: 2 },
      { itemId: 'monster_viscera', dropChance: 60, minQuantity: 1, maxQuantity: 2 }
    ],
    behaviorProfile: {
      aggression: 'TERRITORIAL',
      combatTactic: 'MELEE_RUSH',
      fleeThresholdPct: 15,
      preferWeakestTarget: true,
      preferSpellcasting: false,
      loreNotes: 'Fiercely territorial pack hunters of the Whispering Woods that lunge relentlessly at intruders.'
    },
    equipment: {},
    activeBuffs: [],
    knownSpells: [],
    knownAbilities: ['lunge'],
    resistances: ['cold'],
    weaknesses: ['fire'],
    factions: ['WILD'],
    relationships: [],
    questIds: []
  },
  'mob_bandit_cutthroat': {
    id: 'mob_bandit_cutthroat',
    name: 'Highway Cutthroat',
    type: 'MONSTER',
    role: 'NONE',
    level: 2,
    icon: 'bandit.png',
    locationId: 'crossroads',
    gold: 25,
    power: 16,
    stats: {
      name: 'Highway Cutthroat',
      class: 'Rogue',
      level: 2,
      hp: 20, maxHp: 20,
      mana: 0, maxMana: 0,
      stamina: 10, maxStamina: 10,
      concentration: 1, maxConcentration: 1,
      ac: 12,
      xp: 65, maxXp: 100,
      str: 11, dex: 13, con: 12, int: 10, wis: 10, cha: 10
    },
    inventory: [
      { itemId: 'bandit_insignia', quantity: 1 }
    ],
    lootTable: [
      { itemId: 'bandit_insignia', dropChance: 85, minQuantity: 1, maxQuantity: 1 },
      { itemId: 'potion_heal_minor', dropChance: 50, minQuantity: 1, maxQuantity: 2 },
      { itemId: 'distilled_alcohol', dropChance: 30, minQuantity: 1, maxQuantity: 1 }
    ],
    behaviorProfile: {
      aggression: 'AMBUSH',
      combatTactic: 'DEBUFFER',
      fleeThresholdPct: 20,
      preferWeakestTarget: true,
      preferSpellcasting: false,
      loreNotes: 'Outlaws who blind and debilitate travelers with dirty strikes before relieving them of their coin.'
    },
    equipment: { mainHand: 'dagger', body: 'leather_armor' },
    activeBuffs: [],
    knownSpells: [],
    knownAbilities: ['quick_slash', 'dirty_strike'],
    resistances: [],
    weaknesses: [],
    factions: ['BANDITS'],
    relationships: [],
    questIds: []
  },
  'mob_orc_raider': {
    id: 'mob_orc_raider',
    name: 'Iron-Tusk Raider',
    type: 'MONSTER',
    role: 'NONE',
    level: 3,
    icon: 'orc.png',
    locationId: 'highpass',
    gold: 35,
    power: 24,
    stats: {
      name: 'Iron-Tusk Raider',
      class: 'Berserker',
      level: 3,
      hp: 28, maxHp: 28,
      mana: 0, maxMana: 0,
      stamina: 12, maxStamina: 12,
      concentration: 1, maxConcentration: 1,
      ac: 13,
      xp: 85, maxXp: 100,
      str: 14, dex: 11, con: 13, int: 7, wis: 9, cha: 8
    },
    inventory: [
      { itemId: 'orc_tusk', quantity: 1 }
    ],
    lootTable: [
      { itemId: 'orc_tusk', dropChance: 95, minQuantity: 1, maxQuantity: 2 },
      { itemId: 'iron_ingot', dropChance: 55, minQuantity: 1, maxQuantity: 2 },
      { itemId: 'potion_heal', dropChance: 25, minQuantity: 1, maxQuantity: 1 }
    ],
    behaviorProfile: {
      aggression: 'BERSERK',
      combatTactic: 'MELEE_RUSH',
      fleeThresholdPct: 0,
      preferWeakestTarget: false,
      preferSpellcasting: false,
      loreNotes: 'Relentless mountain berserkers who never retreat and crush armor with heavy warhammer blows.'
    },
    equipment: { mainHand: 'warhammer', body: 'leather_armor' },
    activeBuffs: [],
    knownSpells: [],
    knownAbilities: ['heavy_blow'],
    resistances: ['bludgeoning'],
    weaknesses: ['psychic'],
    factions: ['HORDE'],
    relationships: [],
    questIds: []
  },
  'mob_specter': {
    id: 'mob_specter',
    name: 'Restless Specter',
    type: 'MONSTER',
    role: 'NONE',
    level: 3,
    icon: 'ghost.png',
    locationId: 'silverlake',
    gold: 20,
    power: 22,
    stats: {
      name: 'Restless Specter',
      class: 'Wraith',
      level: 3,
      hp: 22, maxHp: 22,
      mana: 20, maxMana: 20,
      stamina: 8, maxStamina: 8,
      concentration: 1, maxConcentration: 1,
      ac: 13,
      xp: 80, maxXp: 100,
      str: 8, dex: 13, con: 10, int: 12, wis: 12, cha: 12
    },
    inventory: [
      { itemId: 'ectoplasm_residue', quantity: 1 }
    ],
    lootTable: [
      { itemId: 'ectoplasm_residue', dropChance: 90, minQuantity: 1, maxQuantity: 2 },
      { itemId: 'mana_crystal', dropChance: 45, minQuantity: 1, maxQuantity: 1 },
      { itemId: 'lich_dust', dropChance: 20, minQuantity: 1, maxQuantity: 1 }
    ],
    behaviorProfile: {
      aggression: 'AGGRESSIVE',
      combatTactic: 'SPELLCASTER',
      fleeThresholdPct: 10,
      preferWeakestTarget: false,
      preferSpellcasting: true,
      loreNotes: 'Ethereal wraiths bound to Silverlake that channel freezing necrotic magic from afar.'
    },
    equipment: {},
    activeBuffs: [],
    knownSpells: [SPELLS.RAY_OF_FROST],
    knownAbilities: [],
    resistances: ['cold', 'necrotic'],
    weaknesses: ['radiant', 'fire'],
    factions: ['UNDEAD'],
    relationships: [],
    questIds: []
  },
  'mob_cavern_crawler': {
    id: 'mob_cavern_crawler',
    name: 'Cavern Crawler',
    type: 'MONSTER',
    role: 'NONE',
    level: 3,
    icon: 'crawler.png',
    locationId: 'obsidian_gate',
    gold: 18,
    power: 25,
    stats: {
      name: 'Cavern Crawler',
      class: 'Aberration',
      level: 3,
      hp: 26, maxHp: 26,
      mana: 10, maxMana: 10,
      stamina: 12, maxStamina: 12,
      concentration: 1, maxConcentration: 1,
      ac: 13,
      xp: 90, maxXp: 100,
      str: 12, dex: 13, con: 13, int: 6, wis: 10, cha: 4
    },
    inventory: [
      { itemId: 'viper_gland', quantity: 1 }
    ],
    lootTable: [
      { itemId: 'viper_gland', dropChance: 85, minQuantity: 1, maxQuantity: 2 },
      { itemId: 'crystalline_dust', dropChance: 60, minQuantity: 1, maxQuantity: 2 },
      { itemId: 'troll_blood', dropChance: 30, minQuantity: 1, maxQuantity: 1 }
    ],
    behaviorProfile: {
      aggression: 'AGGRESSIVE',
      combatTactic: 'DEBUFFER',
      fleeThresholdPct: 0,
      preferWeakestTarget: true,
      preferSpellcasting: false,
      loreNotes: 'Chitinous subterranean stalkers spawned near the Obsidian Gate that inject debilitating venom into their victims.'
    },
    equipment: {},
    activeBuffs: [],
    knownSpells: [],
    knownAbilities: ['venom_bite'],
    resistances: ['poison'],
    weaknesses: ['fire', 'radiant'],
    factions: ['HORDE'],
    relationships: [],
    questIds: []
  }
};

export const MOBS = MOB_TEMPLATES;

export const MOB_SPAWN_TABLE: Record<string, string[]> = {
  'crossroads': ['mob_goblin_scavenger', 'mob_bandit_cutthroat'],
  'miners_path': ['mob_goblin_scavenger', 'mob_wolf'],
  'farm_fields': ['mob_goblin_scavenger', 'mob_bandit_cutthroat'],
  'whispering_woods': ['mob_wolf', 'mob_goblin_scavenger'],
  'silverlake': ['mob_bandit_cutthroat', 'mob_specter'],
  'highpass': ['mob_orc_raider', 'mob_wolf'],
  'obsidian_gate': ['mob_cavern_crawler', 'mob_specter', 'mob_orc_raider'],
  'ironhold': ['mob_goblin_scavenger'],
  'alerion': ['mob_bandit_cutthroat'],
  'eldoria': ['mob_wolf']
};
