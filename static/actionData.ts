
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
          },
          { target: 'TARGET', field: 'variables.relation', op: 'ADD', value: 10 },
          { target: 'TARGET', field: 'variables.trust', op: 'ADD', value: 5 },
          { target: 'TARGET', field: 'variables.mood', op: 'SET', value: 'gracious' }
      ],
      nextDialogues: [
          "The golden braziers flare in recognition as you approach the altar again.",
          "A priestess bows softly: 'The Dawnfather's grace still lingers upon your brow.'",
          "Kneel whenever the road grows dark, blessed traveler."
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
          },
          { target: 'TARGET', field: 'variables.relation', op: 'ADD', value: 8 },
          { target: 'TARGET', field: 'variables.trust', op: 'ADD', value: 6 }
      ],
      nextDialogues: [
          "The floating grimoires part before you, recognizing an initiate of the cipher.",
          "New marginalia glow in silver ink: 'The Warlord's siege engines muster beyond the Obsidian Gate.'",
          "Turn the pages carefully—deeper theorems await your study."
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

// Merchant Quest & Variable Variants
export const ACT_START_MERCHANT_QUEST: ActionDefinition = {
    id: 'act_start_merchant_quest',
    success: {
        log: "Quest Accepted: Merchant Escort. {{target.name}} remembers your pledge.",
        effects: [
            { target: 'PLAYER', field: 'questIds', op: 'PUSH', value: 'MERCHANT_ESCORT' },
            { target: 'TARGET', field: 'variables.relation', op: 'ADD', value: 15 },
            { target: 'TARGET', field: 'variables.trust', op: 'ADD', value: 12 },
            { target: 'TARGET', field: 'variables.mood', op: 'SET', value: 'grateful' },
            { target: 'TARGET', field: 'variables.contractSigned', op: 'SET', value: true }
        ],
        nextDialogues: [
            "Thank the gods you're still with my caravan—these roads are crawling with raiders.",
            "Once we clear the pass, you'll have first pick of my finest stock.",
            "Keep your weapon ready; I heard movement in the brush."
        ],
        trigger: 'CLOSE'
    }
};

export const ACT_MERCHANT_PATRON_GIFT: ActionDefinition = {
    id: 'act_merchant_patron_gift',
    success: {
        log: "{{target.name}} slips a patron's bundle across the counter. (+1 Healing Potion, +15 Gold)",
        effects: [
            { target: 'PLAYER', field: 'inventory', op: 'ADD', value: { itemId: 'potion_heal', quantity: 1 } },
            { target: 'PLAYER', field: 'gold', op: 'ADD', value: 15 },
            { target: 'TARGET', field: 'variables.relation', op: 'ADD', value: 5 },
            { target: 'TARGET', field: 'variables.patronGiftClaimed', op: 'SET', value: true }
        ],
        nextDialogues: [
            "For a loyal friend of my caravan, the finest reserves are always on hand.",
            "Safe travels, partner—bring me word if the eastern pass clears."
        ],
        trigger: 'CLOSE'
    }
};

export const ACT_MERCHANT_AMENDS: ActionDefinition = {
    id: 'act_merchant_amends',
    reqGold: 15,
    success: {
        log: "You settle old grievances with {{target.name}}. (-15 Gold, Standing restored)",
        effects: [
            { target: 'PLAYER', field: 'gold', op: 'SUB', value: 15 },
            { target: 'TARGET', field: 'variables.relation', op: 'ADD', value: 25 },
            { target: 'TARGET', field: 'variables.trust', op: 'ADD', value: 15 },
            { target: 'TARGET', field: 'variables.mood', op: 'SET', value: 'relieved' }
        ],
        nextDialogues: [
            "Fair enough—coin clears a bitter ledger. Let's start anew.",
            "Keep your hands on the counter and we'll trade square."
        ],
        trigger: 'CLOSE'
    }
};

// Bandit Interactions & Variable Variants
export const ACT_PAY_BANDIT_TRIBUTE: ActionDefinition = {
  id: 'act_pay_bandit',
  reqGold: 50,
  success: {
      log: "You toss {{target.name}} a coin purse. They pocket it and lower their blade.",
      effects: [
          { target: 'PLAYER', field: 'gold', op: 'SUB', value: 50 },
          { target: 'TARGET', field: 'variables.relation', op: 'ADD', value: 20 },
          { target: 'TARGET', field: 'variables.tributesPaid', op: 'ADD', value: 1 },
          { target: 'TARGET', field: 'variables.mood', op: 'SET', value: 'greedy' },
          { target: 'FACTION', targetId: 'bandits', field: 'standing', op: 'ADD', value: 6 }
      ],
      nextDialogues: [
          "Well, well—our favorite paying traveler returns to the toll road.",
          "Keep your purse strings loose and we'll keep our blades sheathed.",
          "The tariff hasn't gone down, friend."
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
     log: "{{target.name}} pales and backs off, gripped by fear.",
     effects: [
         { target: 'TARGET', field: 'variables.fear', op: 'ADD', value: 30 },
         { target: 'TARGET', field: 'variables.relation', op: 'SUB', value: 10 },
         { target: 'TARGET', field: 'variables.mood', op: 'SET', value: 'shaken' }
     ],
     nextDialogues: [
         "Easy there! I remember that glare—we want no trouble with you.",
         "Take the road, traveler. My crew knows better than to cross you twice."
     ],
     trigger: 'CLOSE'
  },
  failure: {
     log: "{{target.name}} laughs at your attempt and lunges!",
     effects: [
         { target: 'TARGET', field: 'variables.relation', op: 'SUB', value: 15 },
         { target: 'TARGET', field: 'variables.fear', op: 'SUB', value: 5 }
     ],
     trigger: 'COMBAT'
  }
};

export const ACT_BANDIT_SHAKEDOWN: ActionDefinition = {
  id: 'act_bandit_shakedown',
  success: {
     log: "Trembling at your reputation, {{target.name}} surrenders their loot without a fight! (+30 Gold, +15 XP)",
     effects: [
         { target: 'PLAYER', field: 'gold', op: 'ADD', value: 30 },
         { target: 'PLAYER', field: 'stats.xp', op: 'ADD', value: 15 },
         { target: 'TARGET', field: 'variables.fear', op: 'ADD', value: 15 },
         { target: 'TARGET', field: 'variables.mood', op: 'SET', value: 'terrified' },
         { target: 'GAME', field: 'banditsCowed', op: 'ADD', value: 1 }
     ],
     nextDialogues: [
         "Take it—just leave me breathing!",
         "I told the others not to cross your road..."
     ],
     trigger: 'CLOSE'
  }
};

// Guard Interactions & Variable Variants
export const ACT_PERSUADE_GUARD: ActionDefinition = {
    id: 'act_persuade_guard',
    isCheck: true,
    checkAttribute: 'cha',
    difficultyClass: 10,
    success: {
        log: "{{target.name}} salutes crisply. 'Move along, friend of the watch.'",
        effects: [
            { target: 'TARGET', field: 'variables.relation', op: 'ADD', value: 15 },
            { target: 'TARGET', field: 'variables.trust', op: 'ADD', value: 10 },
            { target: 'TARGET', field: 'variables.mood', op: 'SET', value: 'friendly' },
            { target: 'FACTION', targetId: 'kingdom', field: 'standing', op: 'ADD', value: 3 }
        ],
        nextDialogues: [
            "Ah, it's you again. You're vouched for inside the walls.",
            "Captain Varn says the outer watch could use more dependable folk like you.",
            "Stay sharp if you head toward the misty northern marshes."
        ],
        trigger: 'CLOSE'
    },
    failure: {
        log: "{{target.name}} narrows their eyes. 'Watch yourself, traveler.'",
        effects: [
            { target: 'TARGET', field: 'variables.relation', op: 'SUB', value: 12 },
            { target: 'TARGET', field: 'variables.trust', op: 'SUB', value: 8 },
            { target: 'TARGET', field: 'variables.mood', op: 'SET', value: 'suspicious' }
        ],
        nextDialogues: [
            "Back again? Keep your hands where I can see them.",
            "Smooth talk won't get you past the watch twice—move along."
        ],
        trigger: 'CLOSE'
    }
};

export const ACT_BRIBE_GUARD: ActionDefinition = {
  id: 'act_bribe_guard',
  reqGold: 20,
  success: {
      log: "{{target.name}} pockets the silver and quietly looks the other way.",
      effects: [
          { target: 'PLAYER', field: 'gold', op: 'SUB', value: 20 },
          { target: 'TARGET', field: 'variables.relation', op: 'ADD', value: 20 },
          { target: 'TARGET', field: 'variables.trust', op: 'SUB', value: 5 },
          { target: 'TARGET', field: 'variables.bribesTaken', op: 'ADD', value: 1 },
          { target: 'TARGET', field: 'variables.mood', op: 'SET', value: 'conspiratorial' }
      ],
      nextDialogues: [
          "A discreet friend of the watch is always welcome at this gate.",
          "The night patrol leaves the eastern post unguarded around midnight—just so you know.",
          "Pleasure doing business with someone who understands how the city works."
      ],
      trigger: 'CLOSE'
  }
};

export const ACT_GUARD_BACKUP: ActionDefinition = {
  id: 'act_guard_backup',
  success: {
      log: "{{target.name}} rallies a watch patrol to bolster your flank! (+10 HP, +5 Stability)",
      effects: [
          { target: 'PLAYER', field: 'stats.hp', op: 'ADD', value: 10 },
          { target: 'WORLD', field: 'stability', op: 'ADD', value: 5 },
          { target: 'TARGET', field: 'variables.trust', op: 'ADD', value: 5 },
          { target: 'GAME', field: 'guardFavorsUsed', op: 'ADD', value: 1 }
      ],
      nextDialogues: [
          "The watch stands behind you, Spellblade. Say the word whenever you need steel.",
          "Our patrols have doubled along the outer road since we spoke."
      ],
      trigger: 'CLOSE'
  }
};

export const ACT_GUARD_DEFUSE: ActionDefinition = {
  id: 'act_guard_defuse',
  isCheck: true,
  checkAttribute: 'cha',
  difficultyClass: 12,
  success: {
      log: "You lower your posture and soothe {{target.name}}'s suspicions.",
      effects: [
          { target: 'TARGET', field: 'variables.relation', op: 'ADD', value: 22 },
          { target: 'TARGET', field: 'variables.trust', op: 'ADD', value: 10 },
          { target: 'TARGET', field: 'variables.mood', op: 'SET', value: 'cautious' }
      ],
      nextDialogues: [
          "Alright... maybe I judged you too harshly. Stay out of trouble.",
          "The watch has a long memory, but we can let bygones pass."
      ],
      trigger: 'CLOSE'
  },
  failure: {
      log: "{{target.name}} slams their halberd down. 'Enough excuses—draw steel!'",
      effects: [
          { target: 'TARGET', field: 'variables.relation', op: 'SUB', value: 15 }
      ],
      trigger: 'COMBAT'
  }
};

export const ACT_ROYAL_STIPEND: ActionDefinition = {
  id: 'act_royal_stipend',
  success: {
      log: "{{target.name}} grants you a royal war stipend for your loyalty! (+35 Gold, +5 Kingdom Standing)",
      effects: [
          { target: 'PLAYER', field: 'gold', op: 'ADD', value: 35 },
          { target: 'FACTION', targetId: 'kingdom', field: 'standing', op: 'ADD', value: 5 },
          { target: 'TARGET', field: 'variables.trust', op: 'ADD', value: 8 },
          { target: 'GAME', field: 'royalStipendsClaimed', op: 'ADD', value: 1 }
      ],
      nextDialogues: [
          "Use the treasury's coin wisely—the frontier holds only so long as you do.",
          "You have earned the crown's enduring confidence."
      ],
      trigger: 'CLOSE'
  }
};

// Sanctum / Stability Interactions
export const ACT_PURIFY_SANCTUM: ActionDefinition = {
  id: 'act_purify_sanctum',
  isCheck: true,
  checkAttribute: 'wis',
  difficultyClass: 14,
  success: {
    log: "Your blessing steadies the region! (+1 Power, +5 Stability)",
    effects: [
        { target: 'PLAYER', field: 'power', op: 'ADD', value: 1 },
        { target: 'WORLD', field: 'stability', op: 'ADD', value: 5 },
        { target: 'GAME', field: 'sanctumsBlessed', op: 'ADD', value: 1 }
    ],
    trigger: 'CLOSE'
  },
  failure: {
     log: "The ritual falters, leaving you drained. (-2 CON)",
     effects: [
         {
             target: 'PLAYER',
             field: 'activeBuffs',
             op: 'PUSH',
             value: { attribute: 'con', amount: -2, duration: 5, name: 'Ritual Fatigue' }
         }
     ],
     trigger: 'CLOSE'
  }
};

// Politics & Tactical Exploration
export const ACT_LISTEN_SECRETS: ActionDefinition = {
  id: 'act_listen_secrets',
  success: {
    log: '{{target.name}} shares valuable whispers of the realm. (+25 XP)',
    effects: [
      { target: 'PLAYER', field: 'stats.xp', op: 'ADD', value: 25 },
      { target: 'TARGET', field: 'variables.relation', op: 'ADD', value: 8 },
      { target: 'TARGET', field: 'variables.trust', op: 'ADD', value: 6 }
    ],
    nextDialogues: [
      "Keep your voice low—the magistrate's envoys were asking after you.",
      "Word from the frontier says the Warlord is gathering siege engines near the pass.",
      "If you need supplies before the storm hits, speak to the merchants now."
    ],
    trigger: 'CLOSE',
  },
};

export const ACT_STEALTH_AMBUSH: ActionDefinition = {
  id: 'act_stealth_ambush',
  isCheck: true,
  checkAttribute: 'dex',
  difficultyClass: 12,
  success: {
    log: 'You strike from the shadows before they can react! (+25 XP, +15 Gold)',
    effects: [
      { target: 'PLAYER', field: 'stats.xp', op: 'ADD', value: 25 },
      { target: 'PLAYER', field: 'gold', op: 'ADD', value: 15 },
      { target: 'TARGET', field: 'variables.fear', op: 'ADD', value: 15 }
    ],
    trigger: 'CLOSE',
  },
  failure: {
    log: 'A snapping twig betrays your position—prepare to fight!',
    trigger: 'COMBAT',
  },
};

export const ACT_SCOUT_WEAKNESS: ActionDefinition = {
  id: 'act_scout_weakness',
  isCheck: true,
  checkAttribute: 'wis',
  difficultyClass: 11,
  success: {
    log: 'You study their movements and spot an opening. (+20 XP, +5 Mana)',
    effects: [
      { target: 'PLAYER', field: 'stats.xp', op: 'ADD', value: 20 },
      { target: 'PLAYER', field: 'stats.mana', op: 'ADD', value: 5 },
    ],
    trigger: 'CLOSE',
  },
  failure: {
    log: 'You misread their stance and lose your footing. (-3 Stamina)',
    effects: [{ target: 'PLAYER', field: 'stats.stamina', op: 'SUB', value: 3 }],
    trigger: 'CLOSE',
  },
};

export const ACT_PICKPOCKET: ActionDefinition = {
  id: 'act_pickpocket',
  isCheck: true,
  checkAttribute: 'dex',
  difficultyClass: 13,
  success: {
    log: 'Nimble fingers lift a heavy coin pouch from {{target.name}}! (+25 Gold, +15 XP)',
    effects: [
      { target: 'PLAYER', field: 'gold', op: 'ADD', value: 25 },
      { target: 'PLAYER', field: 'stats.xp', op: 'ADD', value: 15 },
      { target: 'TARGET', field: 'variables.trust', op: 'SUB', value: 20 },
      { target: 'TARGET', field: 'variables.timesRobbed', op: 'ADD', value: 1 }
    ],
    nextDialogues: [
      "Strange... my coin pouch feels lighter than it did this morning.",
      "Cutpurses have been working the crowd lately—keep a hand on your belt."
    ],
    trigger: 'CLOSE',
  },
  failure: {
    log: '"Thief!" {{target.name}} catches your hand on their purse strings!',
    effects: [
      { target: 'TARGET', field: 'variables.relation', op: 'SUB', value: 35 },
      { target: 'TARGET', field: 'variables.trust', op: 'SUB', value: 25 },
      { target: 'TARGET', field: 'variables.mood', op: 'SET', value: 'furious' }
    ],
    trigger: 'COMBAT',
  },
};

export const ACT_FORAGE_SUPPLIES: ActionDefinition = {
  id: 'act_forage_supplies',
  isCheck: true,
  checkAttribute: 'wis',
  difficultyClass: 10,
  success: {
    log: 'You uncover rare wild herbs and a traveler’s cache! (+1 Red Herb, +20 XP)',
    effects: [
      { target: 'PLAYER', field: 'inventory', op: 'ADD', value: { itemId: 'red_herb', quantity: 1 } },
      { target: 'PLAYER', field: 'stats.xp', op: 'ADD', value: 20 },
    ],
    trigger: 'CLOSE',
  },
  failure: {
    log: 'Only thorny brambles and damp moss here. (-2 Stamina)',
    effects: [{ target: 'PLAYER', field: 'stats.stamina', op: 'SUB', value: 2 }],
    trigger: 'CLOSE',
  },
};

// --- ACTION TEMPLATE REGISTRY ---
export const ACTION_TEMPLATES: Record<string, ActionDefinition> = {
  act_leave: ACT_LEAVE,
  act_trade: ACT_TRADE,
  act_fight: ACT_FIGHT,
  act_siege: ACT_SIEGE,
  act_defend: ACT_DEFEND,
  act_pray: ACT_PRAY,
  act_mine: ACT_MINE,
  act_harvest: ACT_HARVEST,
  act_study: ACT_STUDY,
  act_meditate: ACT_MEDITATE,
  act_start_merchant_quest: ACT_START_MERCHANT_QUEST,
  act_merchant_patron_gift: ACT_MERCHANT_PATRON_GIFT,
  act_merchant_amends: ACT_MERCHANT_AMENDS,
  act_pay_bandit: ACT_PAY_BANDIT_TRIBUTE,
  act_intimidate_bandit: ACT_INTIMIDATE_BANDIT,
  act_bandit_shakedown: ACT_BANDIT_SHAKEDOWN,
  act_persuade_guard: ACT_PERSUADE_GUARD,
  act_bribe_guard: ACT_BRIBE_GUARD,
  act_guard_backup: ACT_GUARD_BACKUP,
  act_guard_defuse: ACT_GUARD_DEFUSE,
  act_royal_stipend: ACT_ROYAL_STIPEND,
  act_purify_sanctum: ACT_PURIFY_SANCTUM,
  act_listen_secrets: ACT_LISTEN_SECRETS,
  act_stealth_ambush: ACT_STEALTH_AMBUSH,
  act_scout_weakness: ACT_SCOUT_WEAKNESS,
  act_pickpocket: ACT_PICKPOCKET,
  act_forage_supplies: ACT_FORAGE_SUPPLIES,
};

