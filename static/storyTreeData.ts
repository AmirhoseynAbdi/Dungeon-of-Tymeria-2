import { StoryTreeNode } from '../types';

export const STORY_TREE_NODES: StoryTreeNode[] = [
  // =========================================================================
  // TIER 0 — ROOT FOCUS
  // =========================================================================
  {
    id: 'story_crossroads_council',
    title: 'Crossroads War Council',
    subtitle: 'Realm Prologue · The Crossroads',
    branch: 'REALM',
    tier: 0,
    col: 1,
    prerequisites: [],
    locationId: 'crossroads',
    targetAgentId: 'npc_merchant_eldric',
    icon: 'npc_eldric.png',
    summary:
      'Iron Horde raiders unsettle the frontier roads. Convene Eldric, Elara, and the Sun Shrine keepers at The Crossroads to decide how the realm responds.',
    worldObjectiveHint:
      'Speak with Merchant Eldric at The Crossroads, or trigger the War Council event directly from the Story Tree.',
    worldChanges: [
      {
        kind: 'LOCATION_MUTATION',
        locationId: 'crossroads',
        stabilityDelta: 10,
        summary: 'The Crossroads: +10% Stability',
      },
      {
        kind: 'AGENT_DIALOGUE',
        agentId: 'npc_merchant_eldric',
        dialogues: [
          'The Crossroads Compact holds! Pick our next doctrine on the Story Tree—Crown Levy or Syndicate Charter.',
          'My riders now watch every northern road from Oakhaven to Highhaven.',
        ],
        summary: 'Merchant Eldric updates his frontier briefings',
      },
      {
        kind: 'PLAYER_RESOURCE',
        goldDelta: 30,
        xpDelta: 45,
        summary: 'Hero receives +30 Gold and +45 XP',
      },
    ],
    storyFlagsGranted: ['council_convened'],
    eventTitle: 'The Crossroads War Council',
    eventDescription:
      'Lanterns sway above the vine-draped crossroads as Merchant Eldric unrolls a stained parchment map. Scouts report Iron Horde warbands pushing out of Whispering Woods and Frostwind Pass. How do you rally the frontier?',
    eventDialogue: [
      'The Iron Horde is no longer a rumor from the north. Tell us how the Crossroads should answer!',
      'Our choice here will unlock the realm’s next strategic doctrine across Highhaven, Oakhaven, and the Sun Shrine.',
    ],
    eventOptions: [
      {
        id: 'story_opt_council_compact',
        label: 'Ratify the Crossroads Compact',
        action: {
          id: 'act_story_council_compact',
          success: {
            log: 'You ratify the Crossroads Compact. Watchfires are lit across the junction, steadying the frontier.',
            completeStoryNodeId: 'story_crossroads_council',
            setStoryFlags: ['council_convened'],
            trigger: 'CLOSE',
          },
        },
      },
      {
        id: 'story_opt_council_intel',
        label: 'Map Raider Supply Lines (INT)',
        action: {
          id: 'act_story_council_intel',
          isCheck: true,
          checkAttribute: 'int',
          difficultyClass: 11,
          success: {
            log: 'Your tactical chart exposes Horde scouting trails through Whispering Woods! Rangers disperse with signal flares.',
            completeStoryNodeId: 'story_crossroads_council',
            setStoryFlags: ['council_convened', 'scout_intel'],
            worldChanges: [
              {
                kind: 'LOCATION_MUTATION',
                locationId: 'whispering_woods',
                stabilityDelta: 10,
                summary: 'Whispering Woods: +10% Stability (Scout Intel)',
              },
              {
                kind: 'PLAYER_ITEM',
                itemId: 'potion_heal',
                quantity: 1,
                summary: 'Bonus: Healing Potion',
              },
            ],
            trigger: 'CLOSE',
          },
          failure: {
            log: 'The frontier scouts bring fragmentary reports, yet the council still rallies behind your Crossroads Compact.',
            completeStoryNodeId: 'story_crossroads_council',
            setStoryFlags: ['council_convened'],
            trigger: 'CLOSE',
          },
        },
      },
      {
        id: 'story_opt_council_world',
        label: 'Coordinate on the Road',
        action: {
          id: 'act_story_council_defer',
          success: {
            log: 'You keep the Crossroads War Council active. Meet Merchant Eldric in the location deck to finalize the compact in person.',
            activateStoryNodeId: 'story_crossroads_council',
            trigger: 'CLOSE',
          },
        },
      },
    ],
    worldNpcOption: {
      id: 'npc_story_crossroads_council',
      label: 'Story Focus: Ratify War Council',
      action: {
        id: 'act_npc_story_crossroads_council',
        success: {
          log: 'Standing beside Eldric at The Crossroads, you seal the Frontier Compact and unlock the Realm Story Doctrines!',
          completeStoryNodeId: 'story_crossroads_council',
          setStoryFlags: ['council_convened'],
          trigger: 'CLOSE',
        },
      },
    },
  },

  // =========================================================================
  // TIER 1 — MUTUALLY EXCLUSIVE STRATEGIC DOCTRINES + ARCANE PATH
  // =========================================================================
  {
    id: 'story_crown_levy',
    title: 'Pact of the Crown Levy',
    subtitle: 'Crown Doctrine · Highhaven Crown City',
    branch: 'CROWN',
    tier: 1,
    col: 0,
    prerequisites: ['story_crossroads_council'],
    mutuallyExclusiveWith: ['story_guild_charter'],
    locationId: 'highhaven_city',
    targetAgentId: 'npc_watch_captain_varn',
    icon: 'crest_alerion.png',
    summary:
      'Pledge the frontier to Highhaven’s Crown Watch. Mobilizes royal garrisons across Highhaven and Oakhaven—mutually exclusive with the Merchant Syndicate Charter.',
    worldObjectiveHint:
      'Meet Watch Captain Varn in Highhaven Crown City or convene the Crown Levy decree from the Story Tree.',
    worldChanges: [
      {
        kind: 'LOCATION_MUTATION',
        locationId: 'highhaven_city',
        stabilityDelta: 5,
        controllingFaction: 'KINGDOM',
        summary: 'Highhaven Crown City: Fortified under Royal Watch (+5% Stability)',
      },
      {
        kind: 'LOCATION_MUTATION',
        locationId: 'oakhaven_town',
        stabilityDelta: 12,
        controllingFaction: 'KINGDOM',
        summary: 'Oakhaven Market Town: +12% Stability',
      },
      {
        kind: 'AGENT_DIALOGUE',
        agentId: 'npc_watch_captain_varn',
        dialogues: [
          'The Crown Levy is signed! Ironhold’s forges await our royal writ next.',
          'Our patrols now hold the high road between Highhaven and Oakhaven.',
        ],
        summary: 'Watch Captain Varn mobilizes royal patrols',
      },
      {
        kind: 'PLAYER_FACTION',
        faction: 'ROYAL_VANGUARD',
        summary: 'Joined Faction: Royal Vanguard',
      },
      {
        kind: 'PLAYER_ITEM',
        itemId: 'iron_greatsword',
        quantity: 1,
        summary: 'Armory Issue: Iron Greatsword',
      },
      {
        kind: 'PLAYER_RESOURCE',
        xpDelta: 75,
        goldDelta: 40,
        summary: 'Hero receives +40 Gold and +75 XP',
      },
    ],
    storyFlagsGranted: ['doctrine_crown'],
    eventTitle: 'Writ of the Crown Levy',
    eventDescription:
      'Watch Captain Varn meets you beneath Highhaven’s heraldic arches. He extends a wax-sealed royal writ: "Commit the frontier to the Crown’s banners, and my garrisons will march—but the Merchant Syndicate will shut its private coffers to us."',
    eventDialogue: [
      'Steel and discipline win wars against the Iron Horde—not guild ledgers.',
      'Sign the Crown Levy and I will open Highhaven’s armory and send our writ to Ironhold.',
    ],
    eventOptions: [
      {
        id: 'story_opt_crown_sign',
        label: 'Swear the Crown Levy',
        action: {
          id: 'act_story_crown_sign',
          success: {
            log: 'You seal the Pact of the Crown Levy. Royal banners rise over Oakhaven and Highhaven, locking out the Syndicate Charter.',
            completeStoryNodeId: 'story_crown_levy',
            setStoryFlags: ['doctrine_crown'],
            trigger: 'CLOSE',
          },
        },
      },
      {
        id: 'story_opt_crown_speech',
        label: 'Inspire the Garrison (CHA)',
        action: {
          id: 'act_story_crown_speech',
          isCheck: true,
          checkAttribute: 'cha',
          difficultyClass: 12,
          success: {
            log: 'Your rallying address fires the Crown Watch! Volunteers reinforce Crossroads as well as Highhaven.',
            completeStoryNodeId: 'story_crown_levy',
            setStoryFlags: ['doctrine_crown', 'inspired_watch'],
            worldChanges: [
              {
                kind: 'LOCATION_MUTATION',
                locationId: 'crossroads',
                stabilityDelta: 10,
                summary: 'The Crossroads: +10% Stability (Royal Volunteers)',
              },
              {
                kind: 'PLAYER_RESOURCE',
                goldDelta: 35,
                summary: 'Bonus: +35 Gold Stipend',
              },
            ],
            trigger: 'CLOSE',
          },
          failure: {
            log: 'The veterans remain stoic, yet Captain Varn still honors the Crown Levy writ.',
            completeStoryNodeId: 'story_crown_levy',
            setStoryFlags: ['doctrine_crown'],
            trigger: 'CLOSE',
          },
        },
      },
      {
        id: 'story_opt_crown_defer',
        label: 'Inspect Highhaven First',
        action: {
          id: 'act_story_crown_defer',
          success: {
            log: 'Crown Levy remains your active focus. Travel to Highhaven Crown City and speak with Watch Captain Varn to seal it in person.',
            activateStoryNodeId: 'story_crown_levy',
            trigger: 'CLOSE',
          },
        },
      },
    ],
    worldNpcOption: {
      id: 'npc_story_crown_levy',
      label: 'Story Focus: Seal Crown Levy',
      action: {
        id: 'act_npc_story_crown_levy',
        success: {
          log: 'Before Captain Varn’s watchmen in Highhaven, you enact the Pact of the Crown Levy!',
          completeStoryNodeId: 'story_crown_levy',
          setStoryFlags: ['doctrine_crown'],
          trigger: 'CLOSE',
        },
      },
    },
  },

  {
    id: 'story_guild_charter',
    title: 'Merchant Syndicate Charter',
    subtitle: 'Guild Doctrine · Oakhaven Market Town',
    branch: 'GUILD',
    tier: 1,
    col: 1,
    prerequisites: ['story_crossroads_council'],
    mutuallyExclusiveWith: ['story_crown_levy'],
    locationId: 'oakhaven_town',
    targetAgentId: 'npc_innkeeper_bram',
    icon: 'npc_eldric.png',
    summary:
      'Back Oakhaven’s free-trade coalition to bankroll private caravans and alchemical supply lines—mutually exclusive with the Crown Levy.',
    worldObjectiveHint:
      'Meet Innkeeper Bram in Oakhaven Market Town or enact the Syndicate Charter from the Story Tree.',
    worldChanges: [
      {
        kind: 'LOCATION_MUTATION',
        locationId: 'oakhaven_town',
        stabilityDelta: 12,
        summary: 'Oakhaven Market Town: +12% Stability',
      },
      {
        kind: 'LOCATION_MUTATION',
        locationId: 'millbrook_town',
        stabilityDelta: 12,
        summary: 'Millbrook River Town: +12% Stability',
      },
      {
        kind: 'AGENT_DIALOGUE',
        agentId: 'npc_innkeeper_bram',
        dialogues: [
          'The Syndicate Charter is already paying dividends—caravans are rolling straight to Millbrook!',
          'Alchemist Elara at The Crossroads now has full Guild funding for her war-tonics.',
        ],
        summary: 'Innkeeper Bram opens Syndicate supply ledgers',
      },
      {
        kind: 'PLAYER_FACTION',
        faction: 'SYNDICATE',
        summary: 'Joined Faction: Free Trade Syndicate',
      },
      {
        kind: 'PLAYER_RESOURCE',
        goldDelta: 115,
        xpDelta: 75,
        summary: 'Syndicate Stipend: +115 Gold and +75 XP',
      },
      {
        kind: 'PLAYER_ITEM',
        itemId: 'potion_heal',
        quantity: 2,
        summary: 'Supply Crate: 2x Healing Potion',
      },
    ],
    storyFlagsGranted: ['doctrine_guild'],
    eventTitle: 'The Merchant Syndicate Charter',
    eventDescription:
      'In the warm backroom of Oakhaven’s tavern, Innkeeper Bram and caravan brokers slide a gilded charter across the table. "The Crown moves too slowly. Sign with the Syndicate and we will fund Elara’s alchemical supplies and fortify every market road."',
    eventDialogue: [
      'Gold moves faster than royal heralds, friend. Back the free towns and we will out-supply the Horde.',
      'Fair warning—Highhaven’s Crown Levy will be closed to you once the Syndicate seal dries.',
    ],
    eventOptions: [
      {
        id: 'story_opt_guild_sign',
        label: 'Sign the Syndicate Charter',
        action: {
          id: 'act_story_guild_sign',
          success: {
            log: 'You sign the Merchant Syndicate Charter! Caravan guards fan out across Oakhaven and Millbrook, locking out the Crown Levy.',
            completeStoryNodeId: 'story_guild_charter',
            setStoryFlags: ['doctrine_guild'],
            trigger: 'CLOSE',
          },
        },
      },
      {
        id: 'story_opt_guild_negotiate',
        label: 'Leverage Better Terms (CHA)',
        action: {
          id: 'act_story_guild_negotiate',
          isCheck: true,
          checkAttribute: 'cha',
          difficultyClass: 12,
          success: {
            log: 'You drive a shrewd bargain! The brokers throw in extra alchemical reagents and fund river patrols in Silverlake.',
            completeStoryNodeId: 'story_guild_charter',
            setStoryFlags: ['doctrine_guild', 'guild_windfall'],
            worldChanges: [
              {
                kind: 'LOCATION_MUTATION',
                locationId: 'silverlake',
                stabilityDelta: 12,
                summary: 'Black Mire & Silverlake: +12% Stability',
              },
              {
                kind: 'PLAYER_RESOURCE',
                goldDelta: 60,
                summary: 'Bonus: +60 Gold Broker Commission',
              },
            ],
            trigger: 'CLOSE',
          },
          failure: {
            log: 'The brokers chuckle at your ambition, but happily honor the standard Syndicate Charter.',
            completeStoryNodeId: 'story_guild_charter',
            setStoryFlags: ['doctrine_guild'],
            trigger: 'CLOSE',
          },
        },
      },
      {
        id: 'story_opt_guild_defer',
        label: 'Visit Oakhaven in Person',
        action: {
          id: 'act_story_guild_defer',
          success: {
            log: 'Merchant Syndicate Charter is now active. Travel to Oakhaven Market Town and speak with Innkeeper Bram to finalize it.',
            activateStoryNodeId: 'story_guild_charter',
            trigger: 'CLOSE',
          },
        },
      },
    ],
    worldNpcOption: {
      id: 'npc_story_guild_charter',
      label: 'Story Focus: Sign Syndicate Charter',
      action: {
        id: 'act_npc_story_guild_charter',
        success: {
          log: 'At Oakhaven’s hearth, you sign the Merchant Syndicate Charter with Innkeeper Bram!',
          completeStoryNodeId: 'story_guild_charter',
          setStoryFlags: ['doctrine_guild'],
          trigger: 'CLOSE',
        },
      },
    },
  },

  {
    id: 'story_sun_ward',
    title: 'Consecrate the Sun-Shrine',
    subtitle: 'Arcane Path · The Crossroads',
    branch: 'ARCANE',
    tier: 1,
    col: 2,
    prerequisites: ['story_crossroads_council'],
    locationId: 'crossroads',
    targetAgentId: 'fac_temple_sun',
    icon: 'temple_sun.png',
    summary:
      'Rekindle the ancient Solar Brazier at The Crossroads to steady Whispering Woods and Black Mire, opening the path to Eldoria’s Starlight Spire.',
    worldObjectiveHint:
      'Visit the Shrine of the Sun at The Crossroads or trigger the consecration ritual from the Story Tree.',
    worldChanges: [
      {
        kind: 'LOCATION_MUTATION',
        locationId: 'whispering_woods',
        stabilityDelta: 12,
        summary: 'Whispering Woods: +12% Stability',
      },
      {
        kind: 'LOCATION_MUTATION',
        locationId: 'silverlake',
        stabilityDelta: 12,
        summary: 'Black Mire & Silverlake: +12% Stability',
      },
      {
        kind: 'AGENT_DIALOGUE',
        agentId: 'fac_temple_sun',
        dialogues: [
          'The Solar Brazier burns clear once more—its beacon reaches all the way to Eldoria’s Starlight Spire.',
          'Travelers walk safely wherever the shrine’s warm radiance touches the road.',
        ],
        summary: 'Shrine of the Sun radiates protective wards',
      },
      {
        kind: 'PLAYER_ITEM',
        itemId: 'holy_water',
        quantity: 2,
        summary: 'Shrine Blessing: 2x Holy Water',
      },
      {
        kind: 'PLAYER_RESOURCE',
        xpDelta: 75,
        summary: 'Hero receives +75 XP',
      },
    ],
    storyFlagsGranted: ['sun_wards_lit'],
    eventTitle: 'Rekindling the Solar Brazier',
    eventDescription:
      'Golden dust drifts around the weathered Shrine of the Sun at The Crossroads. Its ancient bronze bowl stands cold—yet a single focused invocation could relight the frontier wards and awaken Eldoria’s resonance.',
    eventDialogue: [
      'The old Sun-Wards slept for a generation. Channel your resolve to ignite the brazier.',
      'Once lit, the beacon will bolster the southern marsh and forest watch.',
    ],
    eventOptions: [
      {
        id: 'story_opt_sun_ritual',
        label: 'Channel Solar Rite (WIS)',
        action: {
          id: 'act_story_sun_ritual',
          isCheck: true,
          checkAttribute: 'wis',
          difficultyClass: 11,
          success: {
            log: 'A pillar of dawn-gold fire surges from the shrine! Frontier wards flare across Whispering Woods and Silverlake.',
            completeStoryNodeId: 'story_sun_ward',
            setStoryFlags: ['sun_wards_lit', 'radiant_attunement'],
            worldChanges: [
              {
                kind: 'PLAYER_ITEM',
                itemId: 'potion_mana',
                quantity: 1,
                summary: 'Bonus: Mana Potion',
              },
            ],
            trigger: 'CLOSE',
          },
          failure: {
            log: 'The incantation strains your spirit, yet the embers catch and steadily kindle the Sun-Shrine wards.',
            completeStoryNodeId: 'story_sun_ward',
            setStoryFlags: ['sun_wards_lit'],
            trigger: 'CLOSE',
          },
        },
      },
      {
        id: 'story_opt_sun_offering',
        label: 'Offer Lamp Oil & Gold (25g)',
        action: {
          id: 'act_story_sun_offering',
          reqGold: 25,
          success: {
            log: 'You anoint the bronze bowl with sacred oils. Steady golden flames illuminate the Crossroads Shrine.',
            completeStoryNodeId: 'story_sun_ward',
            setStoryFlags: ['sun_wards_lit'],
            trigger: 'CLOSE',
          },
        },
      },
      {
        id: 'story_opt_sun_defer',
        label: 'Approach the Shrine Later',
        action: {
          id: 'act_story_sun_defer',
          success: {
            log: 'Consecrate the Sun-Shrine is now active. Interact with the Shrine of the Sun card at The Crossroads to complete it.',
            activateStoryNodeId: 'story_sun_ward',
            trigger: 'CLOSE',
          },
        },
      },
    ],
    worldNpcOption: {
      id: 'npc_story_sun_ward',
      label: 'Story Focus: Light Solar Brazier',
      action: {
        id: 'act_npc_story_sun_ward',
        success: {
          log: 'You kindle the Shrine of the Sun in person, sending radiant wards across the surrounding wilds!',
          completeStoryNodeId: 'story_sun_ward',
          setStoryFlags: ['sun_wards_lit'],
          trigger: 'CLOSE',
        },
      },
    },
  },

  // =========================================================================
  // TIER 2 — DEEP WORLD OPERATIONS
  // =========================================================================
  {
    id: 'story_ironhold_forge',
    title: 'Ironhold War-Forge Accord',
    subtitle: 'Crown Operation · Ironhold Citadel',
    branch: 'CROWN',
    tier: 2,
    col: 0,
    prerequisites: ['story_crown_levy'],
    locationId: 'ironhold',
    targetAgentId: 'npc_guard_gorim',
    icon: 'npc_gorim.png',
    summary:
      'Deliver the Crown Levy writ to Sentinel Gorim at Ironhold Citadel. Unlocks dwarven siege-steel and pushes Iron Horde raiders back from Frostwind Tundra Pass.',
    worldObjectiveHint:
      'Speak with Sentinel Gorim in Ironhold Citadel or trigger the War-Forge Accord event.',
    worldChanges: [
      {
        kind: 'LOCATION_MUTATION',
        locationId: 'ironhold',
        stabilityDelta: 5,
        summary: 'Ironhold Citadel: Forges at Full War Output (+5% Stability)',
      },
      {
        kind: 'LOCATION_MUTATION',
        locationId: 'highpass',
        stabilityDelta: 18,
        summary: 'Frostwind Tundra Pass: +18% Stability',
      },
      {
        kind: 'AGENT_DIALOGUE',
        agentId: 'npc_guard_gorim',
        dialogues: [
          'Our hammers ring for the Crown and the Mountain! High King Alaric will have his siege steel.',
          'The Frostwind Pass patrols now carry dwarven-forged shields.',
        ],
        summary: 'Sentinel Gorim commits Ironhold smiths to the campaign',
      },
      {
        kind: 'PLAYER_FACTION',
        faction: 'DWARVES',
        summary: 'Joined Faction: Ironhold Dwarves',
      },
      {
        kind: 'PLAYER_ITEM',
        itemId: 'warhammer',
        quantity: 1,
        summary: 'Forge Gift: Dwarven Warhammer',
      },
      {
        kind: 'PLAYER_RESOURCE',
        xpDelta: 95,
        summary: 'Hero receives +95 XP',
      },
    ],
    storyFlagsGranted: ['ironhold_allied'],
    eventTitle: 'The Ironhold War-Forge Accord',
    eventDescription:
      'Sparks cascade through Ironhold’s vaulted halls as Sentinel Gorim inspects your royal crest. "Highhaven wants mountain steel for the northern war? Show us you can bear Ironhold’s weight, and the deep forges will answer."',
    eventDialogue: [
      'A royal seal is parchment; a warhammer is proof. Will Ironhold’s steel march with you?',
      'Strike this accord and our mountaineers will push into Frostwind Tundra Pass.',
    ],
    eventOptions: [
      {
        id: 'story_opt_ironhold_oath',
        label: 'Forge the Mountain Pact (STR)',
        action: {
          id: 'act_story_ironhold_oath',
          isCheck: true,
          checkAttribute: 'str',
          difficultyClass: 12,
          success: {
            log: 'You heft the ceremonial anvil-hammer cleanly! Gorim roars in approval and dispatches dwarven shock-troops to Frostwind Pass.',
            completeStoryNodeId: 'story_ironhold_forge',
            setStoryFlags: ['ironhold_allied', 'dwarven_vanguard'],
            worldChanges: [
              {
                kind: 'LOCATION_MUTATION',
                locationId: 'miners_path',
                stabilityDelta: 15,
                summary: "Miner's Path: +15% Stability",
              },
            ],
            trigger: 'CLOSE',
          },
          failure: {
            log: 'The hammer tests your sinew, yet Gorim respects your grit and ratifies the War-Forge Accord.',
            completeStoryNodeId: 'story_ironhold_forge',
            setStoryFlags: ['ironhold_allied'],
            trigger: 'CLOSE',
          },
        },
      },
      {
        id: 'story_opt_ironhold_trade',
        label: 'Commission War-Forges (40g)',
        action: {
          id: 'act_story_ironhold_trade',
          reqGold: 40,
          success: {
            log: 'Coin and crown-writ seal the Ironhold War-Forge Accord. Armored caravans roll toward Frostwind Pass.',
            completeStoryNodeId: 'story_ironhold_forge',
            setStoryFlags: ['ironhold_allied'],
            trigger: 'CLOSE',
          },
        },
      },
      {
        id: 'story_opt_ironhold_defer',
        label: 'March to Ironhold in Person',
        action: {
          id: 'act_story_ironhold_defer',
          success: {
            log: 'Ironhold War-Forge Accord is active. Travel to Ironhold Citadel and speak with Sentinel Gorim.',
            activateStoryNodeId: 'story_ironhold_forge',
            trigger: 'CLOSE',
          },
        },
      },
    ],
    worldNpcOption: {
      id: 'npc_story_ironhold_forge',
      label: 'Story Focus: Seal War-Forge Accord',
      action: {
        id: 'act_npc_story_ironhold_forge',
        success: {
          log: 'At Ironhold’s great gates, Sentinel Gorim clasps your forearm and commits the mountain forges to war!',
          completeStoryNodeId: 'story_ironhold_forge',
          setStoryFlags: ['ironhold_allied'],
          trigger: 'CLOSE',
        },
      },
    },
  },

  {
    id: 'story_elara_purge',
    title: 'Alchemical Frontier Tonics',
    subtitle: 'Guild Operation · The Crossroads',
    branch: 'GUILD',
    tier: 2,
    col: 1,
    prerequisites: ['story_guild_charter'],
    locationId: 'crossroads',
    targetAgentId: 'npc_alchemist_elara',
    icon: 'npc_elara.png',
    summary:
      'Channel Syndicate funds into Alchemist Elara’s cauldron to synthesize restorative draughts and fire-flasks distributed across Whispering Woods and Millbrook.',
    worldObjectiveHint:
      'Speak with Alchemist Elara at The Crossroads or initiate the synthesis event from the Story Tree.',
    worldChanges: [
      {
        kind: 'LOCATION_MUTATION',
        locationId: 'whispering_woods',
        stabilityDelta: 14,
        summary: 'Whispering Woods: +14% Stability',
      },
      {
        kind: 'LOCATION_MUTATION',
        locationId: 'millbrook_town',
        stabilityDelta: 10,
        summary: 'Millbrook River Town: +10% Stability',
      },
      {
        kind: 'AGENT_DIALOGUE',
        agentId: 'npc_alchemist_elara',
        dialogues: [
          'The Syndicate’s wagons are already delivering our healing draughts and fire-flasks along the river roads!',
          'With this reserve behind Alerion and the Whispering Frontier, the Horde will regret every raid.',
        ],
        summary: 'Alchemist Elara begins mass-producing Frontier Tonics',
      },
      {
        kind: 'PLAYER_ITEM',
        itemId: 'potion_heal_greater',
        quantity: 1,
        summary: 'Lab Reserve: Greater Healing Potion',
      },
      {
        kind: 'PLAYER_ITEM',
        itemId: 'alchemist_fire',
        quantity: 2,
        summary: 'Lab Reserve: 2x Alchemist Fire',
      },
      {
        kind: 'PLAYER_RESOURCE',
        xpDelta: 95,
        summary: 'Hero receives +95 XP',
      },
    ],
    storyFlagsGranted: ['frontier_tonics_ready'],
    eventTitle: 'Elara’s Frontier Tonics',
    eventDescription:
      'Emerald vapor curls from Alchemist Elara’s alembic as Syndicate crates of bloodroot and moonbell stack high beside her tent. "One precise catalyst will turn this batch into enough war-tonics and alchemist fire to supply the whole frontier."',
    eventDialogue: [
      'With Syndicate coin behind my workbench, we can equip entire garrisons instead of one traveler at a time.',
      'Help me stabilize the distillation and we will turn the tide along the woodland roads.',
    ],
    eventOptions: [
      {
        id: 'story_opt_elara_distill',
        label: 'Stabilize the Catalyst (INT)',
        action: {
          id: 'act_story_elara_distill',
          isCheck: true,
          checkAttribute: 'int',
          difficultyClass: 12,
          success: {
            log: 'Perfect equilibrium! Luminous tonics and fire-flasks outfit patrols from Crossroads to Whispering Woods.',
            completeStoryNodeId: 'story_elara_purge',
            setStoryFlags: ['frontier_tonics_ready', 'pure_distillation'],
            worldChanges: [
              {
                kind: 'LOCATION_MUTATION',
                locationId: 'crossroads',
                stabilityDelta: 8,
                summary: 'The Crossroads: Outfitted with Tonics (+8% Stability)',
              },
            ],
            trigger: 'CLOSE',
          },
          failure: {
            log: 'A brief flare singes the workbench, yet Elara salvages enough draughts to outfit the Syndicate wagons.',
            completeStoryNodeId: 'story_elara_purge',
            setStoryFlags: ['frontier_tonics_ready'],
            trigger: 'CLOSE',
          },
        },
      },
      {
        id: 'story_opt_elara_fund',
        label: 'Commission Extra Reagents (35g)',
        action: {
          id: 'act_story_elara_fund',
          reqGold: 35,
          success: {
            log: 'Extra moonbell and crystal dust steady the cauldron. Syndicate couriers depart with crates of Frontier Tonics.',
            completeStoryNodeId: 'story_elara_purge',
            setStoryFlags: ['frontier_tonics_ready'],
            trigger: 'CLOSE',
          },
        },
      },
      {
        id: 'story_opt_elara_defer',
        label: 'Meet Elara at Crossroads',
        action: {
          id: 'act_story_elara_defer',
          success: {
            log: 'Alchemical Frontier Tonics is active. Speak with Alchemist Elara in The Crossroads deck to complete synthesis.',
            activateStoryNodeId: 'story_elara_purge',
            trigger: 'CLOSE',
          },
        },
      },
    ],
    worldNpcOption: {
      id: 'npc_story_elara_purge',
      label: 'Story Focus: Brew Frontier Tonics',
      action: {
        id: 'act_npc_story_elara_purge',
        success: {
          log: 'Working beside Elara’s cauldron, you finish the Frontier Tonics and send wagons toward Whispering Woods!',
          completeStoryNodeId: 'story_elara_purge',
          setStoryFlags: ['frontier_tonics_ready'],
          trigger: 'CLOSE',
        },
      },
    },
  },

  {
    id: 'story_eldoria_spire',
    title: 'Starlight Spire Resonance',
    subtitle: 'Arcane Operation · Eldoria',
    branch: 'ARCANE',
    tier: 2,
    col: 2,
    prerequisites: ['story_sun_ward'],
    locationId: 'eldoria',
    targetAgentId: 'fac_arcane_tower',
    icon: 'tower_magic.png',
    summary:
      'Attune Eldoria’s Starlight Spire to the Crossroads Sun-Shrine, shattering the runic fortifications shielding Warlord Grok at The Obsidian Cavern Gate.',
    worldObjectiveHint:
      'Visit the Starlight Spire in Eldoria or trigger the Resonance alignment from the Story Tree.',
    worldChanges: [
      {
        kind: 'LOCATION_MUTATION',
        locationId: 'eldoria',
        stabilityDelta: 8,
        summary: 'Silver-Spire City of Eldoria: +8% Stability',
      },
      {
        kind: 'LOCATION_MUTATION',
        locationId: 'obsidian_gate',
        stabilityDelta: 15,
        summary: 'The Obsidian Cavern Gate: +15% Stability (Fortifications Weakened)',
      },
      {
        kind: 'AGENT_DIALOGUE',
        agentId: 'fac_arcane_tower',
        dialogues: [
          'The Starlight Spire hums in unison with the Crossroads Shrine—Warlord Grok’s wards are cracking!',
          'Elven arcana stands ready for the reclamation of Whispering Woods and the final assault.',
        ],
        summary: 'Starlight Spire locks onto the Obsidian Gate',
      },
      {
        kind: 'PLAYER_FACTION',
        faction: 'ELVES',
        summary: 'Joined Faction: Eldoria Conclave',
      },
      {
        kind: 'PLAYER_ITEM',
        itemId: 'mana_crystal',
        quantity: 1,
        summary: 'Spire Resonance: Mana Crystal',
      },
      {
        kind: 'PLAYER_RESOURCE',
        xpDelta: 100,
        summary: 'Hero receives +100 XP',
      },
    ],
    storyFlagsGranted: ['spire_aligned'],
    eventTitle: 'Alignment of the Starlight Spire',
    eventDescription:
      'Moonlit prisms rotate slowly atop Eldoria’s Starlight Spire. Because the Crossroads Sun-Shrine burns again, the elven lenses can lock a beam of starlight straight toward The Obsidian Cavern Gate.',
    eventDialogue: [
      'Link the Crossroads beacon to Eldoria’s prisms and the Obsidian Gate’s barrier will fracture.',
      'Step into the astrolabe ring and align the ley-lines.',
    ],
    eventOptions: [
      {
        id: 'story_opt_spire_align',
        label: 'Align the Ley-Prisms (INT)',
        action: {
          id: 'act_story_spire_align',
          isCheck: true,
          checkAttribute: 'int',
          difficultyClass: 13,
          success: {
            log: 'Silver starlight arcs across the northern sky, shattering the outer ward around the Obsidian Cavern Gate!',
            completeStoryNodeId: 'story_eldoria_spire',
            setStoryFlags: ['spire_aligned', 'eldoria_blessing'],
            worldChanges: [
              {
                kind: 'PLAYER_ITEM',
                itemId: 'potion_mana_greater',
                quantity: 1,
                summary: 'Bonus: Greater Mana Potion',
              },
            ],
            trigger: 'CLOSE',
          },
          failure: {
            log: 'The prisms shudder out of phase before locking on—weakening the Obsidian Gate’s defenses nonetheless.',
            completeStoryNodeId: 'story_eldoria_spire',
            setStoryFlags: ['spire_aligned'],
            trigger: 'CLOSE',
          },
        },
      },
      {
        id: 'story_opt_spire_focus',
        label: 'Anchor the Astrolabe Safely',
        action: {
          id: 'act_story_spire_focus',
          success: {
            log: 'You anchor Eldoria’s Starlight Spire to the Crossroads Shrine. A pale beam pierces the northern storm clouds.',
            completeStoryNodeId: 'story_eldoria_spire',
            setStoryFlags: ['spire_aligned'],
            trigger: 'CLOSE',
          },
        },
      },
      {
        id: 'story_opt_spire_defer',
        label: 'Travel to Eldoria First',
        action: {
          id: 'act_story_spire_defer',
          success: {
            log: 'Starlight Spire Resonance is active. Travel to Eldoria and interact with the Arcane Tower.',
            activateStoryNodeId: 'story_eldoria_spire',
            trigger: 'CLOSE',
          },
        },
      },
    ],
    worldNpcOption: {
      id: 'npc_story_eldoria_spire',
      label: 'Story Focus: Align Starlight Spire',
      action: {
        id: 'act_npc_story_eldoria_spire',
        success: {
          log: 'From Eldoria’s moonlit terrace, you align the Starlight Spire and fracture the Obsidian Gate’s barrier!',
          completeStoryNodeId: 'story_eldoria_spire',
          setStoryFlags: ['spire_aligned'],
          trigger: 'CLOSE',
        },
      },
    },
  },

  // =========================================================================
  // TIER 3 — CONVERGING REALM MOBILIZATION
  // =========================================================================
  {
    id: 'story_alerion_rally',
    title: 'Rally the Oasis Banner',
    subtitle: 'Realm Mobilization · Alerion',
    branch: 'CROWN',
    tier: 3,
    col: 0.5,
    prerequisites: ['story_ironhold_forge', 'story_elara_purge'],
    prereqMode: 'ANY',
    locationId: 'alerion',
    targetAgentId: 'npc_king_alaric',
    icon: 'king_alaric.png',
    summary:
      'Stand before High King Alaric in the Sun-Crown Oasis of Alerion to muster the southern legions and grain stores for the assault on the Obsidian Gate.',
    worldObjectiveHint:
      'Speak with High King Alaric in Alerion or convene the Oasis Banner event from the Story Tree.',
    worldChanges: [
      {
        kind: 'LOCATION_MUTATION',
        locationId: 'alerion',
        stabilityDelta: 10,
        summary: 'Sun-Crown Oasis of Alerion: +10% Stability',
      },
      {
        kind: 'LOCATION_MUTATION',
        locationId: 'farm_fields',
        stabilityDelta: 15,
        summary: 'Sunscorched Outpost: +15% Stability',
      },
      {
        kind: 'LOCATION_MUTATION',
        locationId: 'obsidian_gate',
        stabilityDelta: 10,
        summary: 'The Obsidian Cavern Gate: Vanguard Siege Pressure (+10% Stability)',
      },
      {
        kind: 'AGENT_DIALOGUE',
        agentId: 'npc_king_alaric',
        dialogues: [
          'The Oasis Banner marches north at your command! Shatter Warlord Grok at the Obsidian Gate.',
          'Every granary from Sunscorched Outpost to Highhaven feeds our vanguard.',
        ],
        summary: 'High King Alaric rallies the southern army',
      },
      {
        kind: 'PLAYER_RESOURCE',
        goldDelta: 100,
        xpDelta: 120,
        summary: 'War Chest: +100 Gold and +120 XP',
      },
    ],
    storyFlagsGranted: ['oasis_rallied'],
    eventTitle: 'The Oasis War Banner',
    eventDescription:
      'Beneath Alerion’s crimson mesas, High King Alaric reviews lines of sun-armored lancers. "Iron and medicine have steadied the frontier. Give the word, champion, and Alerion’s banner rides for the Obsidian Gate."',
    eventDialogue: [
      'The desert kingdoms have waited for a leader who could unite the crossroads.',
      'Sound the horns of Alerion and we march on Warlord Grok!',
    ],
    eventOptions: [
      {
        id: 'story_opt_alerion_march',
        label: 'Raise the Oasis Banner',
        action: {
          id: 'act_story_alerion_march',
          success: {
            log: 'Horns echo across Alerion’s dunes! High King Alaric commits the southern vanguard to the march on the Obsidian Gate.',
            completeStoryNodeId: 'story_alerion_rally',
            setStoryFlags: ['oasis_rallied'],
            trigger: 'CLOSE',
          },
        },
      },
      {
        id: 'story_opt_alerion_speech',
        label: 'Unite Noble & Guild Hosts (CHA)',
        action: {
          id: 'act_story_alerion_speech',
          isCheck: true,
          checkAttribute: 'cha',
          difficultyClass: 13,
          success: {
            log: 'Knights, dwarven smiths, and caravan mercenaries cheer as one host! Warlord Grok’s forward camps collapse.',
            completeStoryNodeId: 'story_alerion_rally',
            setStoryFlags: ['oasis_rallied', 'united_host'],
            worldChanges: [
              {
                kind: 'LOCATION_MUTATION',
                locationId: 'obsidian_gate',
                stabilityDelta: 12,
                summary: 'The Obsidian Cavern Gate: Forward Camps Broken (+12% Stability)',
              },
            ],
            trigger: 'CLOSE',
          },
          failure: {
            log: 'Old rivalries linger in the ranks, yet King Alaric still raises the Oasis Banner behind you.',
            completeStoryNodeId: 'story_alerion_rally',
            setStoryFlags: ['oasis_rallied'],
            trigger: 'CLOSE',
          },
        },
      },
      {
        id: 'story_opt_alerion_defer',
        label: 'Ride to Alerion First',
        action: {
          id: 'act_story_alerion_defer',
          success: {
            log: 'Rally the Oasis Banner is active. Travel to Alerion and speak with High King Alaric.',
            activateStoryNodeId: 'story_alerion_rally',
            trigger: 'CLOSE',
          },
        },
      },
    ],
    worldNpcOption: {
      id: 'npc_story_alerion_rally',
      label: 'Story Focus: Raise Oasis Banner',
      action: {
        id: 'act_npc_story_alerion_rally',
        success: {
          log: 'At Alerion’s gates, High King Alaric raises the golden banner and orders the northern march!',
          completeStoryNodeId: 'story_alerion_rally',
          setStoryFlags: ['oasis_rallied'],
          trigger: 'CLOSE',
        },
      },
    },
  },

  {
    id: 'story_cleansing_woods',
    title: 'Reclaim Whispering Frontier',
    subtitle: 'Realm Reclamation · Whispering Woods',
    branch: 'ARCANE',
    tier: 3,
    col: 1.5,
    prerequisites: ['story_elara_purge', 'story_eldoria_spire'],
    prereqMode: 'ANY',
    locationId: 'whispering_woods',
    targetAgentId: 'fac_woodcutting_station',
    icon: 'woodcutting.png',
    summary:
      'Reclaim Whispering Woods with alchemical fire and starlight wards, severing the Iron Horde’s supply road and restoring Kingdom & Elven control.',
    worldObjectiveHint:
      'Enter Whispering Woods or launch the Frontier Reclamation event from the Story Tree.',
    worldChanges: [
      {
        kind: 'LOCATION_MUTATION',
        locationId: 'whispering_woods',
        stabilityDelta: 25,
        controllingFaction: 'KINGDOM',
        summary: 'Whispering Woods: Reclaimed (+25% Stability, Kingdom)',
      },
      {
        kind: 'LOCATION_MUTATION',
        locationId: 'obsidian_gate',
        stabilityDelta: 10,
        summary: 'The Obsidian Cavern Gate: Horde Supply Line Severed (+10% Stability)',
      },
      {
        kind: 'PLAYER_ITEM',
        itemId: 'elven_silk',
        quantity: 1,
        summary: 'Frontier Spoils: Elven Silk',
      },
      {
        kind: 'PLAYER_RESOURCE',
        xpDelta: 120,
        summary: 'Hero receives +120 XP',
      },
    ],
    storyFlagsGranted: ['woods_reclaimed'],
    eventTitle: 'Reclaiming the Whispering Frontier',
    eventDescription:
      'Raider watch-fires glow beneath the canopy of Whispering Woods. With ward-lanterns and fire-flasks in hand, your scouts await the signal to clear the ambush camps and reopen the road to Eldoria.',
    eventDialogue: [
      'The Whispering Woods choke the road between Crossroads and Eldoria.',
      'Clear the canopy now and the Obsidian Gate loses its southern lifeline.',
    ],
    eventOptions: [
      {
        id: 'story_opt_woods_purge',
        label: 'Lead the Ranger Sweep',
        action: {
          id: 'act_story_woods_purge',
          success: {
            log: 'Signal flares ignite along the forest ridge! Raider outposts scatter as Whispering Woods returns to safe frontier control.',
            completeStoryNodeId: 'story_cleansing_woods',
            setStoryFlags: ['woods_reclaimed'],
            trigger: 'CLOSE',
          },
        },
      },
      {
        id: 'story_opt_woods_ambush',
        label: 'Outflank Horde Scouts (DEX)',
        action: {
          id: 'act_story_woods_ambush',
          isCheck: true,
          checkAttribute: 'dex',
          difficultyClass: 13,
          success: {
            log: 'Your silent sweep catches the Horde scouts off guard, clearing the woods and recovering hidden silver!',
            completeStoryNodeId: 'story_cleansing_woods',
            setStoryFlags: ['woods_reclaimed', 'forest_rangers'],
            worldChanges: [
              {
                kind: 'PLAYER_RESOURCE',
                goldDelta: 75,
                summary: 'Bonus: +75 Gold Recovered Cache',
              },
            ],
            trigger: 'CLOSE',
          },
          failure: {
            log: 'Skirmishes slow the advance, yet your rangers still break the raider camps across Whispering Woods.',
            completeStoryNodeId: 'story_cleansing_woods',
            setStoryFlags: ['woods_reclaimed'],
            trigger: 'CLOSE',
          },
        },
      },
      {
        id: 'story_opt_woods_defer',
        label: 'Scout Whispering Woods First',
        action: {
          id: 'act_story_woods_defer',
          success: {
            log: 'Reclaim Whispering Frontier is active. Travel to Whispering Woods to complete the reclamation in person.',
            activateStoryNodeId: 'story_cleansing_woods',
            trigger: 'CLOSE',
          },
        },
      },
    ],
    worldNpcOption: {
      id: 'npc_story_cleansing_woods',
      label: 'Story Focus: Secure the Timber Road',
      action: {
        id: 'act_npc_story_cleansing_woods',
        success: {
          log: 'You raise the watch-banners at the timber camp, reclaiming Whispering Woods from the Horde!',
          completeStoryNodeId: 'story_cleansing_woods',
          setStoryFlags: ['woods_reclaimed'],
          trigger: 'CLOSE',
        },
      },
    },
  },

  // =========================================================================
  // TIER 4 — CAPSTONE CONVERGENCE FINALE
  // =========================================================================
  {
    id: 'story_obsidian_gate_assault',
    title: 'Shatter the Obsidian Gate',
    subtitle: 'Realm Finale · The Obsidian Cavern Gate',
    branch: 'REALM',
    tier: 4,
    col: 1,
    prerequisites: ['story_alerion_rally', 'story_cleansing_woods'],
    prereqMode: 'ANY',
    locationId: 'obsidian_gate',
    targetAgentId: 'boss_warlord',
    icon: 'orc_warlord.png',
    summary:
      'Bring the full weight of your chosen realm doctrines against Warlord Grok at The Obsidian Cavern Gate, lifting the siege and breaking the Iron Horde.',
    worldObjectiveHint:
      'Confront Warlord Grok at The Obsidian Cavern Gate or launch the Grand Assault from the Story Tree.',
    worldChanges: [
      {
        kind: 'LOCATION_MUTATION',
        locationId: 'obsidian_gate',
        stabilityDelta: 55,
        controllingFaction: 'KINGDOM',
        isUnderSiege: false,
        summary: 'The Obsidian Cavern Gate: Siege Lifted, Kingdom Control',
      },
      {
        kind: 'LOCATION_MUTATION',
        locationId: 'highpass',
        stabilityDelta: 25,
        controllingFaction: 'KINGDOM',
        summary: 'Frostwind Tundra Pass: Reclaimed (+25% Stability)',
      },
      {
        kind: 'PLAYER_ITEM',
        itemId: 'boss_trophy',
        quantity: 1,
        summary: 'Trophy: Warlord Medallion',
      },
      {
        kind: 'PLAYER_RESOURCE',
        goldDelta: 250,
        xpDelta: 250,
        summary: 'Realm Victory: +250 Gold and +250 XP',
      },
    ],
    storyFlagsGranted: ['obsidian_gate_shattered'],
    eventTitle: 'Assault on the Obsidian Gate',
    eventDescription:
      'Jagged stalactites tremble as your allied banners converge beneath the subterranean arch of The Obsidian Cavern Gate. Warlord Grok steps into the torchlight, roaring a challenge across the shattered chasm.',
    eventDialogue: [
      'Your Crossroads pact, your kings and merchants—none of them will save you at my gate!',
      'Face me in battle or unleash your realm’s siege—let iron decide!',
    ],
    eventOptions: [
      {
        id: 'story_opt_finale_wards',
        label: 'Unleash Coalition Siege & Wards',
        action: {
          id: 'act_story_finale_wards',
          success: {
            log: 'Your allied banners and radiant wards converge in a blinding shockwave, shattering the Obsidian Gate and lifting the siege across the realm!',
            completeStoryNodeId: 'story_obsidian_gate_assault',
            setStoryFlags: ['obsidian_gate_shattered'],
            trigger: 'CLOSE',
          },
        },
      },
      {
        id: 'story_opt_finale_duel',
        label: 'Duel Warlord Grok Personally!',
        action: {
          id: 'act_story_finale_duel',
          type: 'COMBAT_START',
          success: {
            log: 'You charge across the shattered bridge to duel Warlord Grok personally!',
            completeStoryNodeId: 'story_obsidian_gate_assault',
            setStoryFlags: ['obsidian_gate_shattered', 'grok_dueled'],
            trigger: 'COMBAT',
          },
        },
      },
      {
        id: 'story_opt_finale_defer',
        label: 'March to Obsidian Gate First',
        action: {
          id: 'act_story_finale_defer',
          success: {
            log: 'Shatter the Obsidian Gate is marked on your World Map. Travel to The Obsidian Cavern Gate when ready.',
            activateStoryNodeId: 'story_obsidian_gate_assault',
            trigger: 'CLOSE',
          },
        },
      },
    ],
    worldNpcOption: {
      id: 'npc_story_obsidian_gate_assault',
      label: 'Story Focus: Shatter Obsidian Gate',
      action: {
        id: 'act_npc_story_obsidian_gate_assault',
        success: {
          log: 'At the mouth of the cavern, your coalition shatters the Obsidian Gate and ends Warlord Grok’s siege!',
          completeStoryNodeId: 'story_obsidian_gate_assault',
          setStoryFlags: ['obsidian_gate_shattered'],
          trigger: 'CLOSE',
        },
      },
    },
  },
];

export const STORY_TREE_NODE_MAP: Record<string, StoryTreeNode> = STORY_TREE_NODES.reduce(
  (acc, node) => {
    acc[node.id] = node;
    return acc;
  },
  {} as Record<string, StoryTreeNode>
);
