
import { ActionDefinition } from '../types';

// --- GENERIC ACTIONS ---

export const ACT_LEAVE: ActionDefinition = {
  id: 'act_leave',
  success: { log: "You step away.", trigger: 'CLOSE' }
};

export const ACT_TRADE: ActionDefinition = {
  id: 'act_trade',
  success: { trigger: 'TRADE' }
};

export const ACT_FIGHT: ActionDefinition = {
  id: 'act_fight',
  success: { trigger: 'COMBAT' }
};

export const ACT_SIEGE: ActionDefinition = {
  id: 'act_siege',
  success: { log: "You prepare for siege!", trigger: 'SIEGE' }
};

export const ACT_DEFEND: ActionDefinition = {
  id: 'act_defend',
  success: { log: "You rally the defenders!", trigger: 'DEFEND' }
};

export const ACT_ALCHEMY: ActionDefinition = {
  id: 'act_alchemy',
  success: { trigger: 'ALCHEMY' }
};

export const ACT_OPEN_MAP: ActionDefinition = {
  id: 'act_open_map',
  success: { trigger: 'MAP' }
};

export const ACT_HELLO: ActionDefinition = {
  id: 'act_hello',
  success: { log: "They nod in greeting." }
};

// --- FACILITY ACTIONS ---

export const ACT_PRAY: ActionDefinition = {
  id: 'act_pray',
  success: {
      log: "You feel a warm presence. (+10 HP/Mana, +2 WIS)",
      effects: [
          { target: 'PLAYER', field: 'stats.mana', op: 'ADD', value: 10 },
          { target: 'PLAYER', field: 'stats.hp', op: 'ADD', value: 10 },
          { 
              target: 'PLAYER', 
              field: 'activeBuffs', 
              op: 'PUSH', 
              value: { attribute: 'wis', amount: 2, duration: 10, name: 'Divine Blessing' } 
          }
      ],
      trigger: 'CLOSE'
  }
};

export const ACT_MINE: ActionDefinition = {
  id: 'act_mine',
  isCheck: true,
  checkAttribute: 'str',
  difficultyClass: 12,
  success: {
      log: "You extracted valuable ore! (+1 Iron Ingot, +1 Obsidian)",
      effects: [
          { target: 'PLAYER', field: 'inventory', op: 'ADD', value: { itemId: 'iron_ingot', quantity: 1 } },
          { target: 'PLAYER', field: 'inventory', op: 'ADD', value: { itemId: 'obsidian_shard', quantity: 1 } },
          { target: 'PLAYER', field: 'stats.stamina', op: 'SUB', value: 5 }
      ],
      trigger: 'CLOSE'
  },
  failure: {
      log: "Hard labor yields nothing but exhaustion. (-5 Stamina)",
      effects: [
          { target: 'PLAYER', field: 'stats.stamina', op: 'SUB', value: 5 }
      ],
      trigger: 'CLOSE'
  }
};

export const ACT_HARVEST: ActionDefinition = {
  id: 'act_harvest',
  success: {
      log: "You help with the harvest. (+2 Grain, +1 Red Herb)",
      effects: [
          { target: 'PLAYER', field: 'inventory', op: 'ADD', value: { itemId: 'grain', quantity: 2 } },
          { target: 'PLAYER', field: 'inventory', op: 'ADD', value: { itemId: 'red_herb', quantity: 1 } },
          { target: 'PLAYER', field: 'stats.stamina', op: 'SUB', value: 3 }
      ],
      trigger: 'CLOSE'
  }
};

export const ACT_STUDY: ActionDefinition = {
  id: 'act_study',
  success: {
      log: "You study the ancient tomes. (+50 XP, +2 INT)",
      effects: [
          { target: 'PLAYER', field: 'stats.xp', op: 'ADD', value: 50 },
          { target: 'PLAYER', field: 'stats.mana', op: 'SUB', value: 10 },
          { target: 'PLAYER', field: 'stats.stamina', op: 'SUB', value: 5 },
          { 
              target: 'PLAYER', 
              field: 'activeBuffs', 
              op: 'PUSH', 
              value: { attribute: 'int', amount: 2, duration: 10, name: 'Arcane Focus' } 
          }
      ],
      trigger: 'CLOSE'
  }
};

// --- SPECIFIC EVENT ACTIONS ---

// Self Introspection
export const ACT_MEDITATE: ActionDefinition = { 
  id: 'act_meditate',
  success: {
      log: "You regain focus (+5 Mana).",
      effects: [
          { target: 'PLAYER', field: 'stats.mana', op: 'ADD', value: 5 }
      ],
      trigger: 'CLOSE'
  }
};

export const ACT_WRITE_JOURNAL: ActionDefinition = { 
  id: 'act_write_journal',
  success: { log: "You update your logs with recent events." }
};

// Merchant Quest
export const ACT_START_MERCHANT_QUEST: ActionDefinition = {
    id: 'act_start_merchant_quest',
    success: {
        log: "Quest Accepted: Merchant Escort",
        effects: [
            { target: 'PLAYER', field: 'questIds', op: 'PUSH', value: 'MERCHANT_ESCORT' }
        ],
        trigger: 'CLOSE'
    }
};

// Bandit Interactions
export const ACT_PAY_BANDIT_TRIBUTE: ActionDefinition = {
  id: 'act_pay_bandit',
  reqGold: 50,
  success: { 
      log: "You toss them a coin purse. They let you pass.",
      effects: [
          { target: 'PLAYER', field: 'gold', op: 'SUB', value: 50 }
      ],
      trigger: 'CLOSE'
  }
};

export const ACT_INTIMIDATE_BANDIT: ActionDefinition = {
  id: 'act_intimidate_bandit',
  isCheck: true,
  checkAttribute: 'str',
  difficultyClass: 14,
  success: {
     log: "The bandit pales and backs off.",
     trigger: 'CLOSE'
  },
  failure: {
     log: "They laugh at your attempt.",
     trigger: 'COMBAT' // Fail = Fight
  }
};

// Guard Interactions
export const ACT_PERSUADE_GUARD: ActionDefinition = {
    id: 'act_persuade_guard',
    isCheck: true,
    checkAttribute: 'cha',
    difficultyClass: 10,
    success: { log: "'Move along, citizen.'", trigger: 'CLOSE' },
    failure: { log: "'Watch yourself, traveler.'", trigger: 'CLOSE' }
};

export const ACT_BRIBE_GUARD: ActionDefinition = {
  id: 'act_bribe_guard',
  reqGold: 20,
  success: {
      log: "The guard nods and looks the other way.",
      effects: [
          { target: 'PLAYER', field: 'gold', op: 'SUB', value: 20 }
      ],
      trigger: 'CLOSE'
  }
};

// Blight Interactions
export const ACT_CLEANSE_BLIGHT: ActionDefinition = {
  id: 'act_cleanse_blight',
  isCheck: true,
  checkAttribute: 'wis',
  difficultyClass: 15,
  success: {
    log: "You cleansed the spirit! (+1 Power, -5 Blight)",
    effects: [
        { target: 'PLAYER', field: 'power', op: 'ADD', value: 1 },
        { target: 'WORLD', field: 'blightLevel', op: 'SUB', value: 5 }
    ],
    trigger: 'CLOSE'
  },
  failure: {
     log: "The corruption spreads to you! (-2 CON)",
     effects: [
         { 
             target: 'PLAYER', 
             field: 'activeBuffs', 
             op: 'PUSH', 
             value: { attribute: 'con', amount: -2, duration: 5, name: 'Corruption' } 
         }
     ],
     trigger: 'CLOSE'
  }
};

// Politics
export const ACT_LISTEN_SECRETS: ActionDefinition = {
     id: 'act_listen_secrets',
     success: { log: "They share secrets of the realm." }
};

// --- ACTION TEMPLATE REGISTRY ---
export const ACTION_TEMPLATES: Record<string, ActionDefinition> = {
    'act_leave': ACT_LEAVE,
    'act_trade': ACT_TRADE,
    'act_fight': ACT_FIGHT,
    'act_siege': ACT_SIEGE,
    'act_defend': ACT_DEFEND,
    'act_pray': ACT_PRAY,
    'act_mine': ACT_MINE,
    'act_harvest': ACT_HARVEST,
    'act_study': ACT_STUDY,
    'act_meditate': ACT_MEDITATE,
    'act_pay_bandit': ACT_PAY_BANDIT_TRIBUTE,
    'act_intimidate_bandit': ACT_INTIMIDATE_BANDIT,
    'act_persuade_guard': ACT_PERSUADE_GUARD,
    'act_bribe_guard': ACT_BRIBE_GUARD,
    'act_cleanse_blight': ACT_CLEANSE_BLIGHT
};
