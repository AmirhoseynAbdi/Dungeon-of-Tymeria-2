
import { EventDefinition } from '../types';
import * as Actions from './actionData';

export const EVENT_DEFINITIONS: EventDefinition[] = [
  // 0. SIEGE (Top Priority)
  {
    id: 'siege_encounter',
    priority: 1000,
    title: "City Under Siege",
    description: "Smoke rises from the city walls. An army of orcs besieges the gates! King Alaric fights on the battlements.",
    conditions: [
        { type: 'IS_UNDER_SIEGE', value: true }
    ],
    options: [
        { id: 'opt_siege_join', label: 'Join the Horde', action: Actions.ACT_SIEGE },
        { id: 'opt_siege_defend', label: 'Defend the Keep', action: Actions.ACT_DEFEND },
        { id: 'opt_leave', label: 'Flee', action: Actions.ACT_LEAVE }
    ]
  },

  // 1. QUESTS (900+)
  {
    id: 'quest_merchant_delivery',
    priority: 900,
    title: "Delivery Job",
    description: "The Merchant you were escorting sighs with relief. 'We made it! Here is your payment.'",
    conditions: [
        { type: 'HAS_QUEST', value: 'MERCHANT_ESCORT' },
        { type: 'AGENT_ROLE', value: 'MERCHANT' }
    ],
    options: [
        { 
            id: 'opt_complete', 
            label: 'Complete Quest', 
            action: {
                id: 'act_complete_escort',
                success: {
                    log: "Quest Completed! You received 100 Gold.",
                    effects: [
                        { target: 'PLAYER', field: 'gold', op: 'ADD', value: 100 },
                        { target: 'PLAYER', field: 'questIds', op: 'REMOVE', value: 'MERCHANT_ESCORT' }
                    ],
                    trigger: 'CLOSE'
                }
            }
        }
    ]
  },

  // 2. LEADERS (800)
  {
    id: 'political_meeting',
    priority: 800,
    title: "Secret Meeting",
    description: "They recognize your influence. 'My lord, we have a proposition.'",
    conditions: [
      { type: 'MIN_POWER', value: 20 },
      { type: 'AGENT_ROLE', value: 'LEADER' }
    ],
    options: [
      { id: 'opt_listen', label: 'Listen', action: Actions.ACT_LISTEN_SECRETS },
      { id: 'opt_dismiss', label: 'Dismiss', action: Actions.ACT_LEAVE }
    ]
  },

  // 3. BOSSES (700)
  {
    id: 'boss_encounter',
    priority: 700,
    title: "Boss Battle",
    description: "A terrifying presence dominates the area. There is no escape.",
    conditions: [
      { type: 'AGENT_ROLE', value: 'BOSS' }
    ],
    options: [
      { id: 'opt_fight', label: 'Confront', action: Actions.ACT_FIGHT }
    ]
  },

  // 4. MOBS / MONSTERS (600)
  {
    id: 'blighted_creature',
    priority: 650,
    title: "Blighted Horror",
    description: "The creature is twisted by corruption, its eyes glowing with violet energy.",
    conditions: [
      { type: 'MIN_LOCATION_BLIGHT', value: 20 },
      { type: 'AGENT_TYPE', value: 'MONSTER' }
    ],
    options: [
      { id: 'opt_fight', label: 'Attack', action: Actions.ACT_FIGHT },
      { id: 'opt_cleanse', label: 'Cleanse (WIS 15)', action: Actions.ACT_CLEANSE_BLIGHT }
    ]
  },
  {
    id: 'generic_monster',
    priority: 600,
    title: "Monster Encounter",
    description: "A hostile creature blocks your path.",
    conditions: [
      { type: 'AGENT_TYPE', value: 'MONSTER' }
    ],
    options: [
      { id: 'opt_fight', label: 'Attack', action: Actions.ACT_FIGHT },
      { id: 'opt_flee', label: 'Flee', action: Actions.ACT_LEAVE }
    ]
  },

  // 5. BANDITS / ASSASSINS (500)
  {
    id: 'bandit_ambush',
    priority: 500,
    title: "Bandit Ambush",
    description: "A figure steps from the shadows, weapon drawn. 'Your money or your life.'",
    conditions: [
      { type: 'HAS_FACTION', value: 'bandits' }
    ],
    options: [
      { id: 'opt_fight', label: 'Fight', action: Actions.ACT_FIGHT },
      { id: 'opt_pay', label: 'Pay Tribute (50g)', action: Actions.ACT_PAY_BANDIT_TRIBUTE },
      { id: 'opt_intimidate', label: 'Intimidate (STR 14)', action: Actions.ACT_INTIMIDATE_BANDIT }
    ]
  },

  // 6. MERCHANTS / NEUTRAL / CITY / FACILITIES (400)
  {
    id: 'city_interaction',
    priority: 400,
    title: "City Gates",
    description: "You stand before the gates of the settlement. The guards watch you closely.",
    conditions: [
      { type: 'AGENT_TYPE', value: 'CITY' }
    ],
    options: [
      { id: 'opt_enter', label: 'Enter / Trade', action: Actions.ACT_TRADE },
      { id: 'opt_leave', label: 'Leave', action: Actions.ACT_LEAVE }
    ]
  },
  {
    id: 'temple_interaction',
    priority: 400,
    title: "Sacred Temple",
    description: "A place of quiet contemplation and ancient power. The air hums with divine energy.",
    conditions: [
      { type: 'AGENT_ROLE', value: 'TEMPLE' }
    ],
    options: [
      { id: 'opt_pray', label: 'Pray (Heal/Bless)', action: Actions.ACT_PRAY },
      { id: 'opt_leave', label: 'Leave', action: Actions.ACT_LEAVE }
    ]
  },
  {
    id: 'mine_interaction',
    priority: 400,
    title: "Deep Mine",
    description: "The rhythmic sound of pickaxes echoes from the dark tunnels. Rich veins of ore lie deep within.",
    conditions: [
      { type: 'AGENT_ROLE', value: 'MINE' }
    ],
    options: [
      { id: 'opt_work', label: 'Mine Ore (STR 12)', action: Actions.ACT_MINE },
      { id: 'opt_leave', label: 'Leave', action: Actions.ACT_LEAVE }
    ]
  },
  {
    id: 'farm_interaction',
    priority: 400,
    title: "Farmstead",
    description: "Golden fields stretch out before you, ripe for the harvest.",
    conditions: [
      { type: 'AGENT_ROLE', value: 'FARM' }
    ],
    options: [
      { id: 'opt_harvest', label: 'Harvest (Stamina)', action: Actions.ACT_HARVEST },
      { id: 'opt_leave', label: 'Leave', action: Actions.ACT_LEAVE }
    ]
  },
  {
    id: 'tower_interaction',
    priority: 400,
    title: "Arcane Tower",
    description: "A spire of knowledge reaching into the sky. Scrolls and tomes fill every shelf.",
    conditions: [
      { type: 'AGENT_ROLE', value: 'TOWER' }
    ],
    options: [
      { id: 'opt_study', label: 'Study (-10 MP)', action: Actions.ACT_STUDY },
      { id: 'opt_leave', label: 'Leave', action: Actions.ACT_LEAVE }
    ]
  },
  {
    id: 'alchemist_greeting',
    priority: 400,
    title: "The Laboratory",
    description: "The air smells of sulfur and crushed herbs. Bubbling vials line the shelves.",
    conditions: [
      { type: 'AGENT_ROLE', value: 'ALCHEMIST' }
    ],
    options: [
      { id: 'opt_trade', label: 'Buy Reagents', action: Actions.ACT_TRADE },
      { id: 'opt_brew', label: 'Brew Potion', action: Actions.ACT_ALCHEMY },
      { id: 'opt_leave', label: 'Leave', action: Actions.ACT_LEAVE }
    ]
  },
  {
    id: 'merchant_greeting',
    priority: 400,
    title: "Merchant's Wares",
    description: "The merchant eyes you carefully, gauging your coin purse.",
    conditions: [
      { type: 'AGENT_ROLE', value: 'MERCHANT' }
    ],
    options: [
      { id: 'opt_trade', label: 'Trade', action: Actions.ACT_TRADE },
      { 
        id: 'opt_gamble', 
        label: 'Gamble (20g)', 
        action: { 
            id: 'act_gamble',
            type: 'GAMBLE', 
            params: { amount: 20 } 
        } 
      },
      { 
        id: 'opt_quest', 
        label: 'Ask for Work', 
        action: Actions.ACT_START_MERCHANT_QUEST
      },
      { id: 'opt_leave', label: 'Leave', action: Actions.ACT_LEAVE }
    ]
  },
  {
    id: 'city_guard',
    priority: 400,
    title: "City Watch",
    description: "A guard in polished armor stops you. 'State your business.'",
    conditions: [
      { type: 'AGENT_ROLE', value: 'GUARD' }
    ],
    options: [
      { id: 'opt_persuade', label: 'Persuade (CHA 10)', action: Actions.ACT_PERSUADE_GUARD },
      { id: 'opt_bribe', label: 'Bribe (20g)', action: Actions.ACT_BRIBE_GUARD },
      { id: 'opt_leave', label: 'Walk Away', action: Actions.ACT_LEAVE }
    ]
  },

  // 7. SELF (100)
  {
    id: 'self_introspection',
    priority: 100,
    title: "Inner Thoughts",
    description: "You pause to collect your thoughts and assess your journey.",
    conditions: [
      { type: 'AGENT_TYPE', value: 'PLAYER' }
    ],
    options: [
      { id: 'opt_map', label: 'Check Map', action: Actions.ACT_OPEN_MAP },
      { id: 'opt_meditate', label: 'Meditate (+5 Mana)', action: Actions.ACT_MEDITATE },
      { id: 'opt_journal', label: 'Write Journal', action: Actions.ACT_WRITE_JOURNAL },
      { id: 'opt_close', label: 'Continue', action: Actions.ACT_LEAVE }
    ]
  },

  // DEFAULT FALLBACK (0)
  {
    id: 'default_interaction',
    priority: 0,
    title: "Encounter",
    description: "You stand before them.",
    conditions: [],
    options: [
      { id: 'opt_hello', label: 'Hello', action: Actions.ACT_HELLO },
      { id: 'opt_leave', label: 'Leave', action: Actions.ACT_LEAVE }
    ]
  }
];
