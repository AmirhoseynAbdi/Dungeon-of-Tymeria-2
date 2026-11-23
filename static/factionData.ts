import { FactionDefinition } from '../types';

export const INITIAL_FACTIONS: FactionDefinition[] = [
  {
    id: 'CROWN',
    name: 'Crown of Alerion',
    motto: 'Order Through Steel & Banner',
    description:
      'The royal garrison and noble houses defending the crossroads and high roads from frontier raiders.',
    accentColor: '#d9b664',
    leaderAgentId: 'npc_king_alaric',
    homeLocationId: 'highhaven_city',
    rivalFactionIds: ['HORDE', 'MERCHANTS'],
    startingStanding: 15,
  },
  {
    id: 'MERCHANTS',
    name: 'Oakhaven Syndicate',
    motto: 'Coin Moves Faster Than Armies',
    description:
      'Free caravan masters, alchemists, and guild factors who fund supply lines across contested territories.',
    accentColor: '#34d399',
    leaderAgentId: 'npc_merchant_eldric',
    homeLocationId: 'oakhaven_town',
    rivalFactionIds: ['CROWN', 'HORDE'],
    startingStanding: 10,
  },
  {
    id: 'DWARVES',
    name: 'Ironhold Forge-Clans',
    motto: 'Deep Stone, Unbroken Anvil',
    description:
      'Master runic smiths and subterranean sentinels guarding the northern passes and heavy siege armories.',
    accentColor: '#f59e0b',
    leaderAgentId: 'npc_guard_gorim',
    homeLocationId: 'ironhold',
    rivalFactionIds: ['HORDE'],
    startingStanding: 5,
  },
  {
    id: 'ELVES',
    name: 'Silver-Spire Conclave',
    motto: 'Starlight Pierces Every Veil',
    description:
      'Archmages and ward-keepers of Eldoria maintaining ancient leyline seals along the high frontier.',
    accentColor: '#60a5fa',
    leaderAgentId: 'npc_elara',
    homeLocationId: 'eldoria_city',
    rivalFactionIds: ['HORDE'],
    startingStanding: 5,
  },
  {
    id: 'DRUIDS',
    name: 'Circle of Whispering Boughs',
    motto: 'Roots Outlast Every Empire',
    description:
      'Grove tenders and frontier scouts watching the wild forests, river fords, and highland shrines.',
    accentColor: '#46b978',
    homeLocationId: 'whispering_woods',
    rivalFactionIds: ['HORDE'],
    startingStanding: 0,
  },
  {
    id: 'HORDE',
    name: 'Iron Horde',
    motto: 'Iron Takes What Steel Cannot Hold',
    description:
      'Warlord Grok’s northern warbands, orc raiders, and subterranean beasts surging outward from the Obsidian Cavern Gate.',
    accentColor: '#e05252',
    leaderAgentId: 'boss_warlord',
    homeLocationId: 'obsidian_gate',
    rivalFactionIds: ['CROWN', 'MERCHANTS', 'DWARVES', 'ELVES', 'DRUIDS'],
    startingStanding: -65,
  },
];
