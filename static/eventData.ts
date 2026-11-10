import { EventDefinition } from '../types';
import {
  ACT_LEAVE,
  ACT_TRADE,
  ACT_FIGHT,
  ACT_ALCHEMY,
  ACT_PRAY,
  ACT_MINE,
  ACT_HARVEST,
  ACT_STUDY,
  ACT_MEDITATE,
  ACT_PAY_BANDIT_TRIBUTE,
  ACT_INTIMIDATE_BANDIT,
  ACT_PERSUADE_GUARD,
  ACT_BRIBE_GUARD,
  ACT_CLEANSE_BLIGHT,
  ACT_START_MERCHANT_QUEST,
  ACT_LISTEN_SECRETS,
  ACT_STEALTH_AMBUSH,
  ACT_SCOUT_WEAKNESS,
  ACT_PICKPOCKET,
  ACT_FORAGE_SUPPLIES,
} from './actionData';

export const EVENT_DEFINITIONS: EventDefinition[] = [
  // 1. BOSS ENCOUNTER (4 options: Left, Right, Up, Down)
  {
    id: 'evt_boss_warlord',
    priority: 100,
    title: 'Warlord of the Blight',
    description:
      '"KNEEL OR BE CRUSHED!" Warlord Grok raises his blood-forged greatsword as dark energy crackles around the gate.',
    conditions: [{ type: 'AGENT_ROLE', value: 'BOSS' }],
    options: [
      { id: 'opt_boss_fight', label: 'Challenge Warlord', action: ACT_FIGHT },
      { id: 'opt_boss_leave', label: 'Tactical Retreat', action: ACT_LEAVE },
      { id: 'opt_boss_intimidate', label: 'Roar Challenge (STR)', action: ACT_INTIMIDATE_BANDIT },
      { id: 'opt_boss_scout', label: 'Study Stance (WIS)', action: ACT_SCOUT_WEAKNESS },
    ],
  },

  // 2. BLIGHT MONSTER ENCOUNTER (4 options)
  {
    id: 'evt_blight_entity',
    priority: 90,
    title: 'Blighted Aberration',
    description:
      'A creature twisted by dark corruption blocks the path, radiating unnatural cold and malice.',
    conditions: [
      { type: 'AGENT_TYPE', value: 'MONSTER' },
      { type: 'AGENT_ROLE', value: 'BLIGHT' },
    ],
    options: [
      { id: 'opt_blight_fight', label: 'Slay the Horror', action: ACT_FIGHT },
      { id: 'opt_blight_leave', label: 'Slip Past Quietly', action: ACT_LEAVE },
      { id: 'opt_blight_cleanse', label: 'Cleanse Spirit (WIS)', action: ACT_CLEANSE_BLIGHT },
      { id: 'opt_blight_ambush', label: 'Shadow Strike (DEX)', action: ACT_STEALTH_AMBUSH },
    ],
  },

  // 3. BANDIT ENCOUNTER (4 options)
  {
    id: 'evt_bandit_ambush',
    priority: 85,
    title: 'Highway Ambush',
    description:
      'A hooded cutthroat steps from the shadows, blade drawn. "Your coin pouch or your life, traveler!"',
    conditions: [
      { type: 'AGENT_TYPE', value: 'MONSTER' },
      { type: 'HAS_FACTION', value: 'BANDITS' },
    ],
    options: [
      { id: 'opt_bandit_fight', label: 'Draw Steel & Fight', action: ACT_FIGHT },
      { id: 'opt_bandit_evade', label: 'Circle Around', action: ACT_LEAVE },
      { id: 'opt_bandit_intimidate', label: 'Intimidate (STR)', action: ACT_INTIMIDATE_BANDIT },
      { id: 'opt_bandit_pay', label: 'Pay Toll (50g)', action: ACT_PAY_BANDIT_TRIBUTE },
    ],
  },

  // 4. GENERIC MONSTER ENCOUNTER (Goblins, Wolves, Orcs) (4 options)
  {
    id: 'evt_monster_encounter',
    priority: 80,
    title: 'Hostile Encounter',
    description:
      'Fierce eyes lock onto you from the wilds! The creature snarls and prepares to strike.',
    conditions: [{ type: 'AGENT_TYPE', value: 'MONSTER' }],
    options: [
      { id: 'opt_mob_fight', label: 'Fight Creature', action: ACT_FIGHT },
      { id: 'opt_mob_leave', label: 'Flee into Brush', action: ACT_LEAVE },
      { id: 'opt_mob_intimidate', label: 'Scare Off (STR)', action: ACT_INTIMIDATE_BANDIT },
      { id: 'opt_mob_ambush', label: 'Ambush Strike (DEX)', action: ACT_STEALTH_AMBUSH },
    ],
  },

  // 5. ALCHEMIST ENCOUNTER (4 options)
  {
    id: 'evt_alchemist_shop',
    priority: 75,
    title: 'Apothecary Lab',
    description:
      'Simmering glass alembics fill the air with the scent of bloodroot and moonbell. "Care to brew potions or trade reagents?"',
    conditions: [{ type: 'AGENT_ROLE', value: 'ALCHEMIST' }],
    options: [
      { id: 'opt_alch_brew', label: 'Brew Alchemy', action: ACT_ALCHEMY },
      { id: 'opt_alch_leave', label: 'Step Outside', action: ACT_LEAVE },
      { id: 'opt_alch_trade', label: 'Trade Reagents', action: ACT_TRADE },
      { id: 'opt_alch_study', label: 'Study Notes (+XP)', action: ACT_STUDY },
    ],
  },

  // 6. MERCHANT ENCOUNTER (4 options)
  {
    id: 'evt_merchant_shop',
    priority: 70,
    title: 'Traveling Quartermaster',
    description:
      '"Finest blades, tonics, and rare curios in the realm! Step right up and inspect my caravan stock."',
    conditions: [{ type: 'AGENT_ROLE', value: 'MERCHANT' }],
    options: [
      { id: 'opt_merch_trade', label: 'Browse Wares', action: ACT_TRADE },
      { id: 'opt_merch_leave', label: 'Move Along', action: ACT_LEAVE },
      { id: 'opt_merch_quest', label: 'Ask for Work', action: ACT_START_MERCHANT_QUEST },
      { id: 'opt_merch_steal', label: 'Cut Purse (DEX)', action: ACT_PICKPOCKET },
    ],
  },

  // 7. CITY / STRONGHOLD MARKET (4 options)
  {
    id: 'evt_city_market',
    priority: 68,
    title: 'Stronghold Quartermaster',
    description:
      'Banners snap in the wind above the stronghold gates as merchants and armorers hawk their wares in the courtyard.',
    conditions: [{ type: 'AGENT_TYPE', value: 'CITY' }],
    options: [
      { id: 'opt_city_trade', label: 'Enter Market', action: ACT_TRADE },
      { id: 'opt_city_leave', label: 'Patrol District', action: ACT_LEAVE },
      { id: 'opt_city_rest', label: 'Rest & Pray (+HP/MP)', action: ACT_PRAY },
      { id: 'opt_city_rumors', label: 'Gather Rumors (+XP)', action: ACT_LISTEN_SECRETS },
    ],
  },

  // 8. ROYAL / LEADER ENCOUNTER (4 options)
  {
    id: 'evt_leader_audience',
    priority: 65,
    title: 'Royal Audience',
    description:
      '"The Blight creeps closer to our borders each day, Spellblade. Will you stand with the realm?"',
    conditions: [{ type: 'AGENT_ROLE', value: 'LEADER' }],
    options: [
      { id: 'opt_lead_blessing', label: 'Royal Blessing', action: ACT_PRAY },
      { id: 'opt_lead_leave', label: 'Bow & Depart', action: ACT_LEAVE },
      { id: 'opt_lead_secrets', label: 'Realm Counsel (+XP)', action: ACT_LISTEN_SECRETS },
      { id: 'opt_lead_spar', label: 'Honor Duel', action: ACT_FIGHT },
    ],
  },

  // 9. GUARD ENCOUNTER (4 options)
  {
    id: 'evt_guard_patrol',
    priority: 60,
    title: 'Citadel Sentinel',
    description:
      'An armored sentinel rests a gauntleted hand on his warhammer. "State your business, traveler."',
    conditions: [{ type: 'AGENT_ROLE', value: 'GUARD' }],
    options: [
      { id: 'opt_guard_persuade', label: 'Salute & Chat (CHA)', action: ACT_PERSUADE_GUARD },
      { id: 'opt_guard_leave', label: 'Pass Peacefully', action: ACT_LEAVE },
      { id: 'opt_guard_bribe', label: 'Slip 20g Coin', action: ACT_BRIBE_GUARD },
      { id: 'opt_guard_fight', label: 'Cross Blades', action: ACT_FIGHT },
    ],
  },

  // 10. FACILITIES: TEMPLE, MINE, FARM, TOWER (3 to 4 options each)
  {
    id: 'evt_facility_temple',
    priority: 55,
    title: 'Wayfarer Sun Shrine',
    description:
      'Warm golden light radiates from the ancient stone altar, mending wounds and restoring arcane focus.',
    conditions: [{ type: 'AGENT_ROLE', value: 'TEMPLE' }],
    options: [
      { id: 'opt_temple_pray', label: 'Offer Prayer (+HP/MP)', action: ACT_PRAY },
      { id: 'opt_temple_leave', label: 'Continue Onward', action: ACT_LEAVE },
      { id: 'opt_temple_meditate', label: 'Meditate (+5 MP)', action: ACT_MEDITATE },
      { id: 'opt_temple_cleanse', label: 'Purify Relic (WIS)', action: ACT_CLEANSE_BLIGHT },
    ],
  },
  {
    id: 'evt_facility_mine',
    priority: 55,
    title: 'Glittering Ore Vein',
    description: 'Rich seams of iron and volcanic obsidian glint along the exposed rock wall.',
    conditions: [{ type: 'AGENT_ROLE', value: 'MINE' }],
    options: [
      { id: 'opt_mine_dig', label: 'Mine Ore (STR)', action: ACT_MINE },
      { id: 'opt_mine_leave', label: 'Save Stamina', action: ACT_LEAVE },
      { id: 'opt_mine_scout', label: 'Inspect Seam (WIS)', action: ACT_SCOUT_WEAKNESS },
    ],
  },
  {
    id: 'evt_facility_farm',
    priority: 55,
    title: 'Herb & Harvest Glade',
    description: 'Medicinal bloodroot and golden grain flourish in the fertile soil here.',
    conditions: [{ type: 'AGENT_ROLE', value: 'FARM' }],
    options: [
      { id: 'opt_farm_harvest', label: 'Gather Herbs & Grain', action: ACT_HARVEST },
      { id: 'opt_farm_leave', label: 'Leave Untouched', action: ACT_LEAVE },
      { id: 'opt_farm_forage', label: 'Forage Rare Roots (WIS)', action: ACT_FORAGE_SUPPLIES },
    ],
  },
  {
    id: 'evt_facility_tower',
    priority: 55,
    title: 'Arcane Starlight Spire',
    description:
      'Ancient grimoires and celestial charts hum with ley-line energy inside the spire.',
    conditions: [{ type: 'AGENT_ROLE', value: 'TOWER' }],
    options: [
      { id: 'opt_tower_study', label: 'Study Grimoires (+XP)', action: ACT_STUDY },
      { id: 'opt_tower_leave', label: 'Step Outside', action: ACT_LEAVE },
      { id: 'opt_tower_meditate', label: 'Channel Mana (+5 MP)', action: ACT_MEDITATE },
      { id: 'opt_tower_scout', label: 'Read Star Chart (WIS)', action: ACT_SCOUT_WEAKNESS },
    ],
  },

  // 11. DEFAULT FALLBACK (3 options)
  {
    id: 'evt_default_greeting',
    priority: 1,
    title: 'Roadside Encounter',
    description: 'You cross paths with a figure along the realm road.',
    conditions: [],
    options: [
      { id: 'opt_def_chat', label: 'Share Tidings (CHA)', action: ACT_PERSUADE_GUARD },
      { id: 'opt_def_leave', label: 'Greet & Pass', action: ACT_LEAVE },
      { id: 'opt_def_fight', label: 'Draw Weapon', action: ACT_FIGHT },
    ],
  },
];
