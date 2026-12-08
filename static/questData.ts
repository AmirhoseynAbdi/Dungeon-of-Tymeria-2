import { QuestDefinition } from '../types';

export const INITIAL_QUESTS: QuestDefinition[] = [
  {
    id: 'quest_farmers_missing_wife',
    title: "The Farmer's Missing Wife",
    summary:
      "Farmer Harlan's wife Elspeth was abducted from their homestead at dawn. Follow the trail through the ravine, interrogate underworld brokers, or consult Crossroads allies to uncover who took her and bring her home.",
    conditions: [
      {
        type: 'MIN_LEVEL',
        value: 1,
      },
    ],
    starterCard: {
      title: "Farmer Harlan's Desperate Plea",
      npcName: 'Farmer Harlan',
      locationId: 'crossroads',
      icon: 'elder.png',
      description:
        "A mud-splattered farmer stumbles out of the mist and seizes your cloak. 'Mercy, traveler! Raiders struck our homestead at dawn and dragged away my wife, Elspeth! Their wagon tracks lead toward the old mill road—will you help me bring her home?'",
      acceptLabel: 'Accept Quest',
      refuseLabel: 'Refuse',
    },
    rewards: {
      gold: 160,
      xp: 120,
      itemIds: ['potion_heal'],
    },
    worldImpact: {
      worldChanges: [
        {
          kind: 'LOCATION_MUTATION',
          locationId: 'crossroads',
          stabilityDelta: 8,
          summary: 'The Crossroads: +8% Stability (Homesteads Secured)',
        },
        {
          kind: 'LOCATION_MUTATION',
          locationId: 'oakhaven_town',
          stabilityDelta: 5,
          summary: 'Oakhaven Market Town: +5% Stability (Trade Roads Safer)',
        },
      ],
      factionDeltas: { CROWN: 10, MERCHANTS: 8 },
      storyFlagsGranted: ['homesteads_secured'],
      chronicleTitle: "Elspeth Freed from Lord Vane's Cellar",
      chronicleSummary:
        'Rescuing Elspeth and scattering the Ravine Brigands restored safety along the Crossroads farm roads and exposed House Vane’s illicit trade.',
    },
    worldCardOverrides: [
      {
        id: 'qcard_eldric_varka_lead',
        targetAgentId: 'npc_merchant_eldric',
        activeOnStepIds: [
          'step_1_abandoned_cart',
          'step_2_bandit_camp_approach',
          'step_3_bandit_sentries',
          'step_4_rescuing_prisoners',
          'step_5_prisoner_clue',
          'step_6_tracking_slaver',
        ],
        reqNotQuestFlags: ['eldric_broker_lead'],
        hintText: 'Merchant Eldric at The Crossroads may know who buys captives from the ravine raiders.',
        option: {
          id: 'opt_qcard_eldric_varka_lead',
          label: "Quest: Ask Eldric About Elspeth's Buyer",
          action: {
            id: 'act_qcard_eldric_varka_lead',
            success: {
              log: "Merchant Eldric checks his caravan manifests and whispers: 'A broker named Varka fences captives for Lord Vane through Millbrook's back wharf. Skip the mud and confront the broker directly.'",
              effects: [
                { target: 'TARGET', field: 'variables.relation', op: 'ADD', value: 6 },
                { target: 'TARGET', field: 'variables.trust', op: 'ADD', value: 5 },
              ],
              questShift: {
                questId: 'quest_farmers_missing_wife',
                targetStepId: 'step_black_market_broker',
                pathId: 'broker',
                pathLabel: 'Black-Market Trail',
                objectiveCompleted: "Consulted Merchant Eldric's trade ledgers to bypass the ravine search.",
                logNote: 'Eldric traced the raiders’ buyer to a Millbrook fence working for Lord Vane.',
                addQuestFlags: ['eldric_broker_lead', 'knows_vane_name'],
              },
              trigger: 'CLOSE',
            },
          },
        },
      },
      {
        id: 'qcard_elara_shawl_trace',
        targetAgentId: 'npc_alchemist_elara',
        activeOnStepIds: ['step_1_abandoned_cart', 'step_2_bandit_camp_approach'],
        reqNotQuestFlags: ['elara_resin_trace'],
        hintText: 'Alchemist Elara at The Crossroads can analyze residues on clues from the raid.',
        option: {
          id: 'opt_qcard_elara_shawl_trace',
          label: "Quest: Have Elara Trace Shawl Residue",
          action: {
            id: 'act_qcard_elara_shawl_trace',
            success: {
              log: "Alchemist Elara distills silt from Elspeth's shawl. 'Sunken River chalk and brass wagon grease—this isn't common brigands. It's Varka's slaver train heading south right now!'",
              effects: [
                { target: 'TARGET', field: 'variables.relation', op: 'ADD', value: 6 },
                { target: 'PLAYER', field: 'stats.xp', op: 'ADD', value: 20 },
              ],
              questShift: {
                questId: 'quest_farmers_missing_wife',
                targetStepId: 'step_7_confront_slaver',
                pathId: 'alchemical_track',
                pathLabel: 'Alchemical Tracking',
                objectiveCompleted: "Elara's reagent test pinpointed Varka's caravan at the Sunken River Ford.",
                logNote: "Alchemist Elara's analysis led you directly to Varka's iron wagon.",
                addQuestFlags: ['elara_resin_trace'],
              },
              trigger: 'CLOSE',
            },
          },
        },
      },
      {
        id: 'qcard_bandit_interrogate_elspeth',
        targetFaction: 'BANDITS',
        activeOnStepIds: ['step_1_abandoned_cart', 'step_2_bandit_camp_approach', 'step_3_bandit_sentries'],
        reqNotQuestFlags: ['bandit_confessed_varka'],
        hintText: 'Highway bandits along the roads may crack under pressure and reveal where Elspeth was sold.',
        option: {
          id: 'opt_qcard_bandit_interrogate_elspeth',
          label: 'Quest: Interrogate About Harlan’s Raid (STR)',
          action: {
            id: 'act_qcard_bandit_interrogate_elspeth',
            isCheck: true,
            checkAttribute: 'str',
            difficultyClass: 11,
            success: {
              log: "The terrified brigand spills everything: 'Varka already bought the farmer's wife! Catch his iron wagon at the Sunken River Ford!'",
              effects: [
                { target: 'TARGET', field: 'variables.fear', op: 'ADD', value: 25 },
                { target: 'PLAYER', field: 'stats.xp', op: 'ADD', value: 20 },
              ],
              questShift: {
                questId: 'quest_farmers_missing_wife',
                targetStepId: 'step_7_confront_slaver',
                pathId: 'interrogation',
                pathLabel: 'Ravine Confession',
                objectiveCompleted: 'Forced a highway brigand to reveal Varka’s caravan route.',
                logNote: 'A shaken bandit confessed that Varka hauled Elspeth south to the Sunken River Ford.',
                addQuestFlags: ['bandit_confessed_varka'],
              },
              trigger: 'CLOSE',
            },
            failure: {
              log: 'The brigand spits at your boots and refuses to talk, forcing you to keep searching the trail.',
              effects: [{ target: 'TARGET', field: 'variables.relation', op: 'SUB', value: 10 }],
              trigger: 'CLOSE',
            },
          },
        },
      },
    ],
    steps: [
      {
        id: 'step_1_abandoned_cart',
        stepNumber: 1,
        title: 'The Abandoned Grain Cart',
        objective: "Inspect the overturned cart on the Old Mill Road for clues to the raiders' trail.",
        interactionType: 'LOCATION',
        targetName: 'Old Mill Road — Ransacked Wagon',
        icon: 'bandit.png',
        locationId: 'crossroads',
        description:
          "You arrive at a splintered grain cart lying in the ditch. Scattered wheat and a torn blue wool shawl—Elspeth's—hang from a briar bush. Deep iron-shod bootprints lead into the pine ravine, while a stamped brass seal lies half-buried in the mud.",
        options: [
          {
            id: 'opt_step1_examine_tracks',
            label: 'Follow Ravine Bootprints (WIS DC 10)',
            isCheck: true,
            checkAttribute: 'wis',
            difficultyClass: 10,
            nextStepId: 'step_2_bandit_camp_approach',
            failureNextStepId: 'step_2_bandit_camp_approach',
            xpDelta: 15,
            pathId: 'ravine_hunt',
            pathLabel: 'Ravine Pursuit',
            resultLog:
              'You spot red pine resin on a broken arrow shaft—confirming the raiders camp deep in the pine ravine.',
            failureLog:
              'The mud obscures finer details, but the heavy wagon tracks into the pine ravine remain clear.',
          },
          {
            id: 'opt_step1_trace_brass_seal',
            label: 'Trace Noble Broker Seal (INT DC 11)',
            branchTag: 'Alternate Route',
            isCheck: true,
            checkAttribute: 'int',
            difficultyClass: 11,
            nextStepId: 'step_black_market_broker',
            failureNextStepId: 'step_2_bandit_camp_approach',
            xpDelta: 25,
            pathId: 'broker',
            pathLabel: 'Black-Market Trail',
            setsQuestFlags: ['found_broker_seal'],
            resultLog:
              'You recognize the wax stamp of Millbrook’s illicit auction house! Skipping the ravine, you head straight for the broker.',
            failureLog:
              'The muddied stamp is illegible, leaving the pine ravine tracks as your surest lead.',
          },
          {
            id: 'opt_step1_search_wreckage',
            label: 'Salvage Wagon Lockbox (INT DC 10)',
            isCheck: true,
            checkAttribute: 'int',
            difficultyClass: 10,
            nextStepId: 'step_2_bandit_camp_approach',
            failureNextStepId: 'step_2_bandit_camp_approach',
            goldDelta: 20,
            xpDelta: 15,
            resultLog:
              'Beneath a false floorboard in the wrecked cart, you recover Harlan’s hidden pouch (+20g) before taking the trail!',
            failureLog:
              'The lockbox was already smashed open, so you head straight into the pine ravine.',
          },
          {
            id: 'opt_step1_follow_trail',
            label: 'Press Into the Whispering Pines',
            nextStepId: 'step_2_bandit_camp_approach',
            xpDelta: 10,
            pathId: 'ravine_hunt',
            pathLabel: 'Ravine Pursuit',
            resultLog: 'You pocket Elspeth’s torn shawl and press into the dark timberline.',
          },
        ],
      },
      {
        id: 'step_2_bandit_camp_approach',
        stepNumber: 2,
        title: 'Smoke in the Whispering Pines',
        objective: 'Locate the Ravine Brigands’ hidden stockade in the forest hollow.',
        interactionType: 'LOCATION',
        targetName: 'Whispering Woods Ravine',
        icon: 'wolf.png',
        locationId: 'whispering_woods',
        description:
          'Woodsmoke curls between the pines ahead. Peering over a moss-covered ridge, you spot a timber stockade tucked inside a quarry hollow. Two iron-barred cages sit near the firepit, guarded by armed brigands.',
        options: [
          {
            id: 'opt_step2_scout_ridge',
            label: 'Creep Along Upper Ledge (DEX DC 11)',
            isCheck: true,
            checkAttribute: 'dex',
            difficultyClass: 11,
            nextStepId: 'step_3_bandit_sentries',
            failureNextStepId: 'step_3_bandit_sentries',
            failureHpLoss: 3,
            xpDelta: 15,
            resultLog:
              'Moving like a shadow, you reach the stockade blind spot and observe the sentry rotation.',
            failureLog:
              'Loose shale slides under your boot, scraping your knee (-3 HP) as you duck behind a pine trunk.',
          },
          {
            id: 'opt_step2_advance_direct',
            label: 'Advance Down Ravine Path',
            nextStepId: 'step_3_bandit_sentries',
            xpDelta: 10,
            resultLog: 'Weapon in hand, you descend the ravine trail toward the stockade.',
          },
          {
            id: 'opt_step2_climb_pine',
            label: 'Scout Sentry Rotation (WIS DC 10)',
            isCheck: true,
            checkAttribute: 'wis',
            difficultyClass: 10,
            nextStepId: 'step_3_bandit_sentries',
            failureNextStepId: 'step_3_bandit_sentries',
            xpDelta: 20,
            resultLog:
              'From a high bough, you map every guard post and spot the prisoner cages near the rear palisade.',
            failureLog:
              'Thick canopy needles block part of your view, so you slide down and approach the gate.',
          },
        ],
      },
      {
        id: 'step_3_bandit_sentries',
        stepNumber: 3,
        title: 'The Bandit Stockade Sentries',
        objective: 'Overcome, outwit, or bypass the sentries guarding the prisoner cages.',
        interactionType: 'NPC',
        targetName: 'Iron-Tooth Brigand Watchman',
        icon: 'bandit.png',
        locationId: 'whispering_woods',
        description:
          'A scarred brigand leans against the stockade gate sharpening a notched cleaver while his partner counts stolen silver. Behind them, muffled cries echo from the timber cages.',
        options: [
          {
            id: 'opt_step3_storm_gate',
            label: 'Storm the Stockade (Combat)',
            combatEnemyId: 'mob_bandit_cutthroat',
            nextStepId: 'step_4_rescuing_prisoners',
            goldDelta: 20,
            xpDelta: 25,
            resultLog: 'You clash blades with the Iron-Tooth sentry and clear the stockade yard!',
          },
          {
            id: 'opt_step3_bluff_mercenary',
            label: "Bluff as Varka's Courier (CHA DC 11)",
            branchTag: 'Shortcut Path',
            isCheck: true,
            checkAttribute: 'cha',
            difficultyClass: 11,
            nextStepId: 'step_7_confront_slaver',
            failureNextStepId: 'step_4_rescuing_prisoners',
            goldDelta: 15,
            xpDelta: 30,
            pathId: 'courier_ruse',
            pathLabel: 'Courier Ruse',
            setsQuestFlags: ['bluffed_brigands'],
            resultLog:
              "The watchman buys your courier ruse, tosses you road silver (+15g), and tells you Varka's iron wagon just crossed the Sunken River Ford!",
            failureLog:
              'The sentry squints suspiciously, forcing you to knock him cold and rush the cages.',
          },
          {
            id: 'opt_step3_smoke_diversion',
            label: 'Ignite Brush Diversion',
            nextStepId: 'step_4_rescuing_prisoners',
            xpDelta: 15,
            resultLog:
              'Billowing smoke sends the sentries scrambling toward the horses, leaving the cages unguarded.',
          },
          {
            id: 'opt_step3_cut_alarm',
            label: 'Sabotage Alarm Bell (DEX DC 11)',
            isCheck: true,
            checkAttribute: 'dex',
            difficultyClass: 11,
            nextStepId: 'step_4_rescuing_prisoners',
            failureNextStepId: 'step_4_rescuing_prisoners',
            xpDelta: 20,
            resultLog:
              'Your dagger slices the bell rope cleanly, letting you slip past the watchmen to the cages.',
            failureLog:
              'The rope frays with a metallic twang, but you vault into the shadow of the cages in time.',
          },
        ],
      },
      {
        id: 'step_4_rescuing_prisoners',
        stepNumber: 4,
        title: 'Breaking the Timber Cages',
        objective: 'Free the captured homesteaders from the bandit prison wagon.',
        interactionType: 'NPC',
        targetName: 'Caged Homesteaders',
        icon: 'guard.png',
        locationId: 'whispering_woods',
        description:
          'Three bruised villagers rattle the bars of the prison wagon, pleading for release. However, Elspeth is not among them—her cell door hangs open with fresh manacle marks on the floor.',
        options: [
          {
            id: 'opt_step4_smash_lock',
            label: 'Shatter Padlock by Force (STR DC 11)',
            isCheck: true,
            checkAttribute: 'str',
            difficultyClass: 11,
            nextStepId: 'step_5_prisoner_clue',
            failureNextStepId: 'step_5_prisoner_clue',
            xpDelta: 20,
            resultLog:
              'With a thunderous strike, you shear the padlock in two and swing the cage doors wide!',
            failureLog:
              'The heavy lock dents under your blow before finally snapping open on the second heave.',
          },
          {
            id: 'opt_step4_pry_hinges',
            label: 'Lever the Cage Latch Open',
            nextStepId: 'step_5_prisoner_clue',
            xpDelta: 12,
            resultLog: 'You wedge an iron spike into the hasp and pry the prison cage open.',
          },
          {
            id: 'opt_step4_pick_lock',
            label: 'Pick the Rusted Lock (DEX DC 10)',
            isCheck: true,
            checkAttribute: 'dex',
            difficultyClass: 10,
            nextStepId: 'step_5_prisoner_clue',
            failureNextStepId: 'step_5_prisoner_clue',
            xpDelta: 20,
            resultLog:
              'With a deft twist of a wire pin, the rusted tumblers click open without a sound.',
            failureLog:
              'The pin bends in the keyhole, so you wrench the iron latch free by hand.',
          },
        ],
      },
      {
        id: 'step_5_prisoner_clue',
        stepNumber: 5,
        title: "The Freed Prisoners' Warning",
        objective: 'Question the rescued villagers to learn where Elspeth was taken.',
        interactionType: 'NPC',
        targetName: 'Marta the Miller (Rescued Prisoner)',
        icon: 'alchemist.png',
        locationId: 'whispering_woods',
        description:
          "As the freed villagers rub their wrists, an older woman named Marta grabs your arm. 'You're looking for Harlan's wife, aren't you? A flesh-peddler named Varka paid the bandits gold for Elspeth less than an hour ago! His iron wagon rolled south toward the Sunken River Ford!'",
        options: [
          {
            id: 'opt_step5_pursue_varka',
            label: 'Sprint South for the Sunken River Ford',
            nextStepId: 'step_6_tracking_slaver',
            xpDelta: 20,
            resultLog:
              'You direct the freed prisoners safely back toward the road and sprint south after the slaver.',
          },
          {
            id: 'opt_step5_broker_lead',
            label: 'Track Varka’s Millbrook Fence Instead',
            branchTag: 'Alternate Route',
            nextStepId: 'step_black_market_broker',
            xpDelta: 20,
            pathId: 'broker',
            pathLabel: 'Black-Market Trail',
            resultLog:
              'Marta mentions Varka always settles his accounts at the Millbrook wharf. You cut east to intercept his broker.',
          },
        ],
      },
      {
        id: 'step_6_tracking_slaver',
        stepNumber: 6,
        title: "On the Slave Trader's Trail",
        objective: "Intercept Varka's iron-wheeled caravan at the Sunken River Ford.",
        interactionType: 'LOCATION',
        targetName: 'Sunken River Ford',
        icon: 'goblin.png',
        locationId: 'millbrook_town',
        description:
          'Rain begins to fall over the river reeds. Deep ruts carved by a heavy iron-barred wagon cut straight through the churning mudflats. In the distance, you hear the crack of a whip and the creak of axle-wheels.',
        options: [
          {
            id: 'opt_step6_ridge_cutoff',
            label: 'Sprint Across Rocky Bluff (CON DC 11)',
            isCheck: true,
            checkAttribute: 'con',
            difficultyClass: 11,
            nextStepId: 'step_7_confront_slaver',
            failureNextStepId: 'step_7_confront_slaver',
            failureHpLoss: 3,
            xpDelta: 20,
            resultLog:
              'Driving your lungs to the limit, you vault down onto the high road directly ahead of Varka’s caravan!',
            failureLog:
              'Your chest burns from the steep climb (-3 HP), but you still intercept the wagon at the bend.',
          },
          {
            id: 'opt_step6_wade_ford',
            label: 'Push Along Muddy River Ruts',
            nextStepId: 'step_7_confront_slaver',
            xpDelta: 15,
            resultLog: 'Splashing through the knee-deep ford, you close the distance on the caravan.',
          },
          {
            id: 'opt_step6_reed_ambush',
            label: 'Stalk Through High Reeds (DEX DC 11)',
            isCheck: true,
            checkAttribute: 'dex',
            difficultyClass: 11,
            nextStepId: 'step_7_confront_slaver',
            failureNextStepId: 'step_7_confront_slaver',
            xpDelta: 22,
            resultLog:
              'Keeping low in the river reeds, you surge out beside the lead horses and seize the bridle!',
            failureLog:
              'Mud sucks at your boots, but you still lunge forward to block the wagon team.',
          },
        ],
      },
      {
        id: 'step_7_confront_slaver',
        stepNumber: 7,
        title: 'Cornering Varka the Flesh-Peddler',
        objective: 'Force Varka to reveal who purchased Elspeth—or strike a deal for her release.',
        interactionType: 'NPC',
        targetName: 'Varka the Flesh-Peddler',
        icon: 'merchant.png',
        locationId: 'millbrook_town',
        description:
          "You bring the iron wagon to a halt. Varka—a gaunt man draped in oiled leather and brass rings—steps back in alarm, clutching a ledger. 'Hold your blade! The farmer's wife isn't in the wagon—I already delivered her to Lord Vane's steward!'",
        options: [
          {
            id: 'opt_step7_intimidate',
            label: 'Seize Manor Pass & Ledger (CHA DC 12)',
            isCheck: true,
            checkAttribute: 'cha',
            difficultyClass: 12,
            nextStepId: 'step_8_infiltrate_estate',
            failureNextStepId: 'step_8_infiltrate_estate',
            goldDelta: 25,
            xpDelta: 25,
            setsQuestFlags: ['has_vane_ledger'],
            pathId: 'manor_infiltration',
            pathLabel: 'Manor Infiltration',
            resultLog:
              "Varka trembles and surrenders both his wax-sealed pass and his private ledger: 'She's locked in Lord Vane's cellar!'",
            failureLog:
              "Varka's guard lunges, forcing a brief scuffle before Varka confesses: 'Lord Vane took her to his manor cellar!'",
          },
          {
            id: 'opt_step7_fight_guard',
            label: 'Defeat Varka’s Enforcer (Combat)',
            combatEnemyId: 'mob_bandit_cutthroat',
            nextStepId: 'step_8_infiltrate_estate',
            goldDelta: 30,
            xpDelta: 30,
            setsQuestFlags: ['has_vane_ledger'],
            pathId: 'manor_infiltration',
            pathLabel: 'Manor Infiltration',
            resultLog:
              "With his bodyguard defeated, Varka drops his ledger and signet pass—revealing Lord Vane's estate!",
          },
          {
            id: 'opt_step7_shadow_exchange',
            label: 'Arrange Midnight Quay Ransom (-25g)',
            branchTag: 'Shadow Route',
            nextStepId: 'step_shadow_exchange',
            goldDelta: -25,
            xpDelta: 25,
            pathId: 'ransom',
            pathLabel: 'Shadow Exchange',
            resultLog:
              "Varka eyes your coin and agrees to summon Lord Vane's steward to the Millbrook docks for a quiet handoff.",
          },
          {
            id: 'opt_step7_seize_ledger',
            label: 'Snatch Ledger & Head for Vane Manor',
            nextStepId: 'step_8_infiltrate_estate',
            xpDelta: 15,
            setsQuestFlags: ['has_vane_ledger'],
            resultLog:
              "You rip the ledger from Varka's hands. The final entry reads: 'One hostage delivered to Lord Vane's Manor cellar.'",
          },
        ],
      },
      {
        id: 'step_8_infiltrate_estate',
        stepNumber: 8,
        title: "Infiltrating Lord Vane's Estate",
        objective: "Breach the walls of Lord Vane's manor and reach the lower cellars.",
        interactionType: 'LOCATION',
        targetName: "Lord Vane's Walled Manor",
        icon: 'guard.png',
        locationId: 'highhaven_city',
        description:
          'Torchlight glints off the wrought-iron spikes of Lord Vane’s hillside estate. Halberdiers patrol the front courtyard while a narrow service stair leads down toward the wine cellars beneath the keep.',
        options: [
          {
            id: 'opt_step8_scale_wall',
            label: 'Scale Ivy Stonework (DEX DC 12)',
            isCheck: true,
            checkAttribute: 'dex',
            difficultyClass: 12,
            nextStepId: 'step_9_freeing_elspeth',
            failureNextStepId: 'step_9_freeing_elspeth',
            failureHpLoss: 4,
            xpDelta: 25,
            resultLog:
              'Hand over hand, you climb the wet stone and drop silently beside the cellar entrance.',
            failureLog:
              'Thorns tear at your cloak (-4 HP) as you tumble into the courtyard shrubs, slipping into the cellar stairwell.',
          },
          {
            id: 'opt_step8_use_pass',
            label: 'Bluff Gatehouse with Seal Pass',
            nextStepId: 'step_9_freeing_elspeth',
            xpDelta: 20,
            resultLog:
              'The sleepy gatekeeper waves you through the service arch toward the lower cellars.',
          },
          {
            id: 'opt_step8_drainage_grate',
            label: 'Wrench Open Iron Culvert (STR DC 11)',
            isCheck: true,
            checkAttribute: 'str',
            difficultyClass: 11,
            nextStepId: 'step_9_freeing_elspeth',
            failureNextStepId: 'step_9_freeing_elspeth',
            xpDelta: 25,
            resultLog:
              'You bend the rusted iron drainage bars aside and crawl straight into the manor sub-cellar!',
            failureLog:
              'The grate groans loudly, but gives way just before the courtyard patrol rounds the corner.',
          },
          {
            id: 'opt_step8_ambush_patrol',
            label: 'Overpower Courtyard Guard (Combat)',
            combatEnemyId: 'mob_bandit_cutthroat',
            nextStepId: 'step_9_freeing_elspeth',
            goldDelta: 20,
            xpDelta: 25,
            resultLog:
              'You silence the courtyard halberdier, take his lantern, and descend the cellar steps.',
          },
        ],
      },
      {
        id: 'step_9_freeing_elspeth',
        stepNumber: 9,
        title: 'Freeing Elspeth in the Cellar',
        objective: 'Deal with the Manor Warden, unlock the iron grate, and free Elspeth.',
        interactionType: 'NPC',
        targetName: 'Elspeth & The Manor Warden',
        icon: 'skeleton.png',
        locationId: 'highhaven_city',
        description:
          'At the bottom of the damp stone stairs, a burly Manor Warden stands before a locked iron grate. Inside the cell, Elspeth looks up in astonishment as you emerge from the shadows.',
        options: [
          {
            id: 'opt_step9_fight_warden',
            label: 'Strike Down the Warden (Combat)',
            combatEnemyId: 'mob_bandit_cutthroat',
            nextStepId: 'step_10_safe_return',
            goldDelta: 25,
            xpDelta: 30,
            resultLog:
              'You fell the Manor Warden, snatch the heavy brass ring of keys, and unlock Elspeth’s cell!',
          },
          {
            id: 'opt_step9_ambush_warden',
            label: 'Trap Warden in Wine Vault',
            nextStepId: 'step_10_safe_return',
            xpDelta: 25,
            resultLog:
              'You lure the warden into the vault, slam the oak bolt shut, and unlock Elspeth’s chains!',
          },
          {
            id: 'opt_step9_intimidate_warden',
            label: 'Intimidate Warden for Keys (CHA DC 12)',
            isCheck: true,
            checkAttribute: 'cha',
            difficultyClass: 12,
            nextStepId: 'step_10_safe_return',
            failureNextStepId: 'step_10_safe_return',
            goldDelta: 20,
            xpDelta: 30,
            setsQuestFlags: ['has_vane_ledger'],
            resultLog:
              'Seeing Lord Vane’s bloodied signet, the warden drops his keyring and account book and flees up the stairs!',
            failureLog:
              'The warden hesitates just long enough for you to disarm him and seize the cell keys.',
          },
        ],
      },
      {
        id: 'step_10_safe_return',
        stepNumber: 10,
        title: 'Homecoming at the Homestead',
        objective: 'Escort Elspeth safely back to Farmer Harlan and decide what to do with proof of House Vane’s crimes.',
        interactionType: 'NPC',
        targetName: 'Farmer Harlan & Elspeth',
        icon: 'elder.png',
        locationId: 'crossroads',
        description:
          "Dawn breaks over the fields as you guide Elspeth back down the lane. Farmer Harlan drops his pitchfork and embraces his wife with tears of relief. 'You saved our family from ruin! Will you simply leave us in peace, or expose Lord Vane to the Crown Watch?'",
        options: [
          {
            id: 'opt_step10_complete',
            label: 'Reunite Harlan & Elspeth Quietly',
            nextStepIndex: 'COMPLETE',
            xpDelta: 25,
            endingTitle: 'Homecoming at the Homestead',
            endingSummary:
              'You brought Elspeth safely back to Farmer Harlan without drawing immediate retaliation on the homestead.',
            resultLog:
              'You reunited Elspeth with Farmer Harlan and restored hope to the Crossroads farms!',
          },
          {
            id: 'opt_step10_expose_vane',
            label: 'Expose House Vane to the Crown Watch',
            branchTag: 'Justice Ending',
            nextStepIndex: 'COMPLETE',
            rewardBonusGold: 45,
            rewardBonusXp: 35,
            setsQuestFlags: ['vane_exposed_early'],
            endingTitle: 'House Vane Exposed',
            endingSummary:
              'You returned Elspeth home and handed Lord Vane’s trafficking evidence straight to the Watch, rallying the Crown against his syndicate.',
            worldImpactOverride: {
              worldChanges: [
                {
                  kind: 'LOCATION_MUTATION',
                  locationId: 'crossroads',
                  stabilityDelta: 10,
                  summary: 'The Crossroads: +10% Stability (House Vane Exposed)',
                },
                {
                  kind: 'LOCATION_MUTATION',
                  locationId: 'highhaven_city',
                  stabilityDelta: 6,
                  summary: 'Highhaven Crown City: +6% Stability (Watch Alerted)',
                },
              ],
              factionDeltas: { CROWN: 16, MERCHANTS: 6 },
              storyFlagsGranted: ['homesteads_secured', 'vane_exposed_early'],
              chronicleTitle: 'Elspeth Freed & House Vane Indicted',
              chronicleSummary:
                'Not only did you rescue Elspeth from Lord Vane’s estate, you delivered his cellar ledger to the Crown Watch—earning royal gratitude and a stern bounty.',
            },
            resultLog:
              'Elspeth is safe and the Watch issues an immediate inquiry into Lord Vane’s manor (+45 Bonus Gold)!',
          },
        ],
      },
      // --- NONLINEAR ALTERNATE BRANCH STEPS ---
      {
        id: 'step_black_market_broker',
        stepNumber: 11,
        title: "The Millbrook Wharf Broker",
        objective: "Corner Lord Vane's back-alley broker at Millbrook Wharf to choose a quiet exchange or a manor raid.",
        interactionType: 'NPC',
        targetName: 'Corwin the Wharf Broker',
        icon: 'merchant.png',
        locationId: 'millbrook_town',
        pathId: 'broker',
        pathLabel: 'Black-Market Trail',
        description:
          "Lantern light flickers across rain-slick timber at Millbrook Wharf. Corwin—Lord Vane's discreet ledger-keeper—freezes as you step out of the fog. 'Easy, traveler! If it's the farmer's wife you want, we can settle this cleanly at the quay—or you can try your luck against Vane's manor walls.'",
        options: [
          {
            id: 'opt_broker_ransom_route',
            label: 'Arrange Midnight Quay Release (-20g)',
            branchTag: 'Shadow Exchange',
            nextStepId: 'step_shadow_exchange',
            goldDelta: -20,
            xpDelta: 25,
            pathId: 'ransom',
            pathLabel: 'Shadow Exchange',
            resultLog:
              'Corwin pockets the hush coin and sends a runner to bring Elspeth to the pier under cover of fog.',
          },
          {
            id: 'opt_broker_force_pass',
            label: 'Demand Manor Service Pass (CHA DC 11)',
            branchTag: 'Manor Assault',
            isCheck: true,
            checkAttribute: 'cha',
            difficultyClass: 11,
            nextStepId: 'step_8_infiltrate_estate',
            failureNextStepId: 'step_8_infiltrate_estate',
            xpDelta: 30,
            setsQuestFlags: ['has_vane_ledger'],
            pathId: 'manor_infiltration',
            pathLabel: 'Manor Infiltration',
            resultLog:
              'Pale with dread, Corwin surrenders the manor cellar pass and Lord Vane’s signed tally book!',
            failureLog:
              'Corwin bolts into the mist, dropping the manor pass on the cobbles as he flees.',
          },
          {
            id: 'opt_broker_fight',
            label: 'Subdue Broker’s Hired Blade (Combat)',
            combatEnemyId: 'mob_bandit_cutthroat',
            nextStepId: 'step_9_freeing_elspeth',
            goldDelta: 30,
            xpDelta: 35,
            setsQuestFlags: ['has_vane_ledger'],
            pathId: 'cellar_shortcut',
            pathLabel: 'Cellar Backdoor',
            resultLog:
              'Defeating his bodyguard yields the cellar tunnel key straight beneath Lord Vane’s manor!',
          },
        ],
      },
      {
        id: 'step_shadow_exchange',
        stepNumber: 12,
        title: 'Midnight Quay Handoff',
        objective: 'Secure Elspeth at the foggy Millbrook pier—either honoring the quiet truce or turning the tables on Vane’s steward.',
        interactionType: 'NPC',
        targetName: "Lord Vane's Steward & Elspeth",
        icon: 'elder.png',
        locationId: 'millbrook_town',
        pathId: 'ransom',
        pathLabel: 'Shadow Exchange',
        description:
          "A hooded boat glides up to the mossy pilings. Elspeth steps onto the dock unharmed while Lord Vane's masked steward holds out a sealed writ of silence. 'Take the woman and vanish—neither the Watch nor Vane need ever know we met.'",
        options: [
          {
            id: 'opt_shadow_honor_truce',
            label: 'Take Elspeth Home & Keep the Silence',
            branchTag: 'Bloodless Ending',
            nextStepIndex: 'COMPLETE',
            rewardBonusGold: 30,
            xpDelta: 30,
            endingTitle: 'Quiet Midnight Ransom',
            endingSummary:
              'You secured Elspeth’s bloodless release at Millbrook Quay without tipping off Lord Vane’s garrison, winning quiet admiration among Oakhaven’s brokers.',
            worldImpactOverride: {
              worldChanges: [
                {
                  kind: 'LOCATION_MUTATION',
                  locationId: 'crossroads',
                  stabilityDelta: 6,
                  summary: 'The Crossroads: +6% Stability (Quiet Return)',
                },
                {
                  kind: 'LOCATION_MUTATION',
                  locationId: 'millbrook_town',
                  stabilityDelta: 8,
                  summary: 'Millbrook River Town: +8% Stability (Discreet Truce)',
                },
              ],
              factionDeltas: { MERCHANTS: 15, CROWN: 4 },
              storyFlagsGranted: ['homesteads_secured', 'shadow_ransom_deal'],
              chronicleTitle: 'Elspeth Freed at Millbrook Quay',
              chronicleSummary:
                'Rather than storming House Vane’s estate, you negotiated a midnight river handoff—returning Elspeth safely while winning underworld respect.',
            },
            resultLog:
              'You escort Elspeth quietly back to Harlan under the stars; the Millbrook brokers reward your discretion (+30 Bonus Gold).',
          },
          {
            id: 'opt_shadow_double_cross',
            label: 'Ambush Steward & Seize Writ (Combat)',
            branchTag: 'Turn the Tables',
            combatEnemyId: 'mob_bandit_cutthroat',
            nextStepId: 'step_10_safe_return',
            goldDelta: 35,
            xpDelta: 35,
            setsQuestFlags: ['has_vane_ledger'],
            resultLog:
              'Once Elspeth is clear of the boat, you strike down the steward and claim his blood-sealed manor writ!',
          },
        ],
      },
    ],
  },
  {
    id: 'quest_whispering_reliquary',
    title: 'The Ashwood Reliquary',
    summary:
      'A humming iron-bound reliquary was dug up beneath the Crossroads milestone. Decide whether to unseal its arcane secrets, lock it in Citadel wards, or auction it to shadowy collectors.',
    conditions: [
      {
        type: 'MIN_LEVEL',
        value: 1,
      },
    ],
    starterCard: {
      title: 'The Humming Reliquary',
      npcName: 'Dig-Site Mason',
      locationId: 'crossroads',
      icon: 'alchemist.png',
      description:
        "A shaken mason sets a rune-etched iron box at your feet. 'We cracked an old vault beneath the Crossroads road and this thing started whispering in frost-light. The Watch wants it buried, the alchemists want it opened, and smugglers are already circling. What do we do?'",
      acceptLabel: 'Take Charge of the Reliquary',
      refuseLabel: 'Leave It Alone',
    },
    rewards: {
      gold: 130,
      xp: 110,
      itemIds: ['potion_mana_minor'],
    },
    worldImpact: {
      worldChanges: [
        {
          kind: 'LOCATION_MUTATION',
          locationId: 'crossroads',
          stabilityDelta: 6,
          summary: 'The Crossroads: +6% Stability (Reliquary Resolved)',
        },
      ],
      factionDeltas: { MAGES: 10 },
      storyFlagsGranted: ['reliquary_resolved'],
      chronicleTitle: 'Mystery of the Ashwood Reliquary',
      chronicleSummary:
        'Your handling of the unearthed Ashwood Reliquary reshaped arcane and civic currents around The Crossroads.',
    },
    worldCardOverrides: [
      {
        id: 'qcard_elara_reliquary',
        targetAgentId: 'npc_alchemist_elara',
        activeOnStepIds: ['rel_step_1_crossroads_vault', 'rel_step_citadel_ward', 'rel_step_broker_bid'],
        reqNotQuestFlags: ['reliquary_elara_consulted'],
        hintText: 'Alchemist Elara at The Crossroads can safely study the Ashwood Reliquary.',
        option: {
          id: 'opt_qcard_elara_reliquary',
          label: 'Quest: Consult Elara on the Reliquary',
          action: {
            id: 'act_qcard_elara_reliquary',
            success: {
              log: "Elara's lenses gleam as frost-runes answer her tuning fork. 'It's a Pre-Shattering ley condenser! Bring it to my circle and we can safely unbind its power.'",
              effects: [
                { target: 'TARGET', field: 'variables.relation', op: 'ADD', value: 10 },
                { target: 'PLAYER', field: 'stats.xp', op: 'ADD', value: 20 },
              ],
              questShift: {
                questId: 'quest_whispering_reliquary',
                targetStepId: 'rel_step_arcane_study',
                pathId: 'arcane_unbinding',
                pathLabel: 'Arcane Unbinding',
                objectiveCompleted: 'Sought Alchemist Elara’s counsel on the Ashwood Reliquary.',
                logNote: 'Alchemist Elara identified the relic as a ley condenser and offered to unbind it.',
                addQuestFlags: ['reliquary_elara_consulted'],
              },
              trigger: 'CLOSE',
            },
          },
        },
      },
      {
        id: 'qcard_eldric_reliquary',
        targetAgentId: 'npc_merchant_eldric',
        activeOnStepIds: ['rel_step_1_crossroads_vault', 'rel_step_arcane_study', 'rel_step_citadel_ward'],
        reqNotQuestFlags: ['reliquary_eldric_appraised'],
        hintText: 'Merchant Eldric knows wealthy collectors who would bid handsomely for an intact reliquary.',
        option: {
          id: 'opt_qcard_eldric_reliquary',
          label: 'Quest: Have Eldric Appraise Reliquary',
          action: {
            id: 'act_qcard_eldric_reliquary',
            success: {
              log: "Eldric whistles low as he weighs the rune-box. 'Oakhaven's vault-collectors will pay triple royal wages for this unopened. Meet my buyer at dusk.'",
              effects: [
                { target: 'TARGET', field: 'variables.relation', op: 'ADD', value: 8 },
              ],
              questShift: {
                questId: 'quest_whispering_reliquary',
                targetStepId: 'rel_step_broker_bid',
                pathId: 'syndicate_auction',
                pathLabel: 'Syndicate Auction',
                objectiveCompleted: 'Asked Merchant Eldric to arrange a private appraisal.',
                logNote: 'Merchant Eldric lined up a secretive syndicate bidder for the intact reliquary.',
                addQuestFlags: ['reliquary_eldric_appraised'],
              },
              trigger: 'CLOSE',
            },
          },
        },
      },
      {
        id: 'qcard_guard_reliquary',
        targetAgentRole: 'GUARD',
        activeOnStepIds: ['rel_step_1_crossroads_vault', 'rel_step_arcane_study', 'rel_step_broker_bid'],
        reqNotQuestFlags: ['reliquary_watch_notified'],
        hintText: 'Reporting the unearthed reliquary to a Citadel Guard shifts the quest toward Watch containment.',
        option: {
          id: 'opt_qcard_guard_reliquary',
          label: 'Quest: Report Reliquary to the Watch',
          action: {
            id: 'act_qcard_guard_reliquary',
            success: {
              log: "The sentinel salutes sharply. 'Unbound relics draw raiders and worse. Escort it to the iron ward-post and the Crown will reward your duty.'",
              effects: [
                { target: 'TARGET', field: 'variables.relation', op: 'ADD', value: 10 },
              ],
              questShift: {
                questId: 'quest_whispering_reliquary',
                targetStepId: 'rel_step_citadel_ward',
                pathId: 'citadel_ward',
                pathLabel: 'Citadel Containment',
                objectiveCompleted: 'Reported the unearthed reliquary to the Citadel Watch.',
                logNote: 'The Watch ordered the reliquary escorted to the iron ward-post for sealing.',
                addQuestFlags: ['reliquary_watch_notified'],
              },
              trigger: 'CLOSE',
            },
          },
        },
      },
    ],
    steps: [
      {
        id: 'rel_step_1_crossroads_vault',
        stepNumber: 1,
        title: 'The Unearthed Vault',
        objective: 'Examine the humming Ashwood Reliquary and decide who should claim or contain it.',
        interactionType: 'LOCATION',
        targetName: 'Crossroads Sunken Culvert',
        icon: 'alchemist.png',
        locationId: 'crossroads',
        description:
          'Pale silver runes pulse across the iron casing as cold air curls over the stones. You can study the seal yourself, turn it over to Watch containment, or seek a private buyer—or pause to consult NPCs in the world deck.',
        options: [
          {
            id: 'rel_opt_arcane_path',
            label: 'Study the Ley Seal (INT DC 11)',
            branchTag: 'Arcane Path',
            isCheck: true,
            checkAttribute: 'int',
            difficultyClass: 11,
            nextStepId: 'rel_step_arcane_study',
            failureNextStepId: 'rel_step_arcane_study',
            xpDelta: 25,
            pathId: 'arcane_unbinding',
            pathLabel: 'Arcane Unbinding',
            resultLog: 'You trace the harmonic pattern and prepare a controlled unbinding ritual.',
            failureLog: 'A frost spark nips your fingers, warning you to prepare an arcane circle carefully.',
          },
          {
            id: 'rel_opt_watch_path',
            label: 'Prepare Iron Ward for the Watch',
            branchTag: 'Crown Path',
            nextStepId: 'rel_step_citadel_ward',
            xpDelta: 20,
            pathId: 'citadel_ward',
            pathLabel: 'Citadel Containment',
            resultLog: 'You wrap the humming box in salt-cloth and march it toward the Watch garrison.',
          },
          {
            id: 'rel_opt_auction_path',
            label: 'Seek a Private Collector',
            branchTag: 'Syndicate Path',
            nextStepId: 'rel_step_broker_bid',
            xpDelta: 20,
            pathId: 'syndicate_auction',
            pathLabel: 'Syndicate Auction',
            resultLog: 'Word spreads swiftly along the caravan fires—an interested buyer awaits by the back lane.',
          },
        ],
      },
      {
        id: 'rel_step_arcane_study',
        stepNumber: 2,
        title: 'Circle of Unbinding',
        objective: 'Channel the reliquary’s ley core safely without letting the frost-shade break free.',
        interactionType: 'NPC',
        targetName: 'Alchemist Elara & The Ley Seal',
        icon: 'alchemist.png',
        locationId: 'crossroads',
        pathId: 'arcane_unbinding',
        pathLabel: 'Arcane Unbinding',
        description:
          'Chalk rings glow across the apothecary floor as the reliquary lid unlatches. A swirling frost-wisp coils upward—either bend it into a focusing shard or banish it cleanly.',
        options: [
          {
            id: 'rel_opt_bind_shard',
            label: 'Harmonize Ley Core (INT DC 12)',
            branchTag: 'Arcane Ending',
            isCheck: true,
            checkAttribute: 'int',
            difficultyClass: 12,
            nextStepIndex: 'COMPLETE',
            failureNextStepIndex: 'COMPLETE',
            failureHpLoss: 4,
            rewardBonusXp: 55,
            rewardItemId: 'potion_mana_minor',
            endingTitle: 'Unbound Starlight Condenser',
            endingSummary:
              'You harmonized the Ashwood Reliquary with Elara, enriching Crossroads alchemy and earning esteem among the Mages.',
            worldImpactOverride: {
              worldChanges: [
                {
                  kind: 'LOCATION_MUTATION',
                  locationId: 'crossroads',
                  stabilityDelta: 7,
                  summary: 'The Crossroads: +7% Stability (Arcane Wards Strengthened)',
                },
              ],
              factionDeltas: { MAGES: 18, DRUIDS: 6 },
              storyFlagsGranted: ['reliquary_resolved', 'reliquary_arcane_bound'],
              chronicleTitle: 'Ashwood Reliquary Harmonized',
              chronicleSummary:
                'Unbinding the Ashwood Reliquary infused the Crossroads apothecary with steady ley power and won the gratitude of arcane scholars.',
            },
            resultLog: 'The frost-wisp settles into a luminous crystal shard—empowering the Crossroads wards!',
            failureLog: 'A chill blast grazes you (-4 HP) before the seal stabilizes into a usable crystal.',
          },
          {
            id: 'rel_opt_banish_wisp',
            label: 'Shatter Wisp in Combat',
            combatEnemyId: 'mob_specter',
            nextStepIndex: 'COMPLETE',
            rewardBonusGold: 35,
            rewardBonusXp: 40,
            endingTitle: 'Purged Reliquary Vault',
            endingSummary:
              'You dispersed the restless frost-spirit bound inside the reliquary and claimed its silver casing.',
            resultLog: 'The restless wisp dissolves in sparks of light, leaving the silver reliquary safe.',
          },
        ],
      },
      {
        id: 'rel_step_citadel_ward',
        stepNumber: 3,
        title: 'Iron Ward of the Watch',
        objective: 'Deliver the Ashwood Reliquary to the Watch garrison and seal it beneath Crown authority.',
        interactionType: 'NPC',
        targetName: 'Citadel Ward-Quartermaster',
        icon: 'guard.png',
        locationId: 'highhaven_city',
        pathId: 'citadel_ward',
        pathLabel: 'Citadel Containment',
        description:
          'At the Watch post, iron shackles and salt braziers stand ready. A courier offers a generous Crown stipend for placing the volatile relic under royal lock and key.',
        options: [
          {
            id: 'rel_opt_seal_crown',
            label: 'Seal Reliquary Under Crown Lock',
            branchTag: 'Crown Ending',
            nextStepIndex: 'COMPLETE',
            rewardBonusGold: 50,
            rewardBonusXp: 30,
            endingTitle: 'Sealed in the Citadel Vaults',
            endingSummary:
              'You surrendered the Ashwood Reliquary to the Watch, bolstering Crossroads defenses and earning Crown favor.',
            worldImpactOverride: {
              worldChanges: [
                {
                  kind: 'LOCATION_MUTATION',
                  locationId: 'crossroads',
                  stabilityDelta: 10,
                  summary: 'The Crossroads: +10% Stability (Watch Vault Secured)',
                },
                {
                  kind: 'LOCATION_MUTATION',
                  locationId: 'highhaven_city',
                  stabilityDelta: 5,
                  summary: 'Highhaven Crown City: +5% Stability',
                },
              ],
              factionDeltas: { CROWN: 18 },
              storyFlagsGranted: ['reliquary_resolved', 'reliquary_crown_sealed'],
              chronicleTitle: 'Reliquary Locked in Citadel Vaults',
              chronicleSummary:
                'Rather than risking an arcane breach, you turned the Ashwood Reliquary over to the Crown Watch, fortifying the road.',
            },
            resultLog: 'The Watch seals the reliquary in cold iron and pays out a royal commendation (+50 Bonus Gold).',
          },
        ],
      },
      {
        id: 'rel_step_broker_bid',
        stepNumber: 4,
        title: 'The Dusk Collector',
        objective: 'Negotiate the price of the intact reliquary with Oakhaven’s shadowy collector.',
        interactionType: 'NPC',
        targetName: 'Veiled Syndicate Collector',
        icon: 'merchant.png',
        locationId: 'oakhaven_town',
        pathId: 'syndicate_auction',
        pathLabel: 'Syndicate Auction',
        description:
          'A velvet-cloaked collector sets two heavy coin purses beside a lead-lined coffer. "Untouched, unrecorded, and ours before moonrise. Name your terms."',
        options: [
          {
            id: 'rel_opt_sell_high',
            label: 'Drive Up the Auction Price (CHA DC 11)',
            branchTag: 'Syndicate Ending',
            isCheck: true,
            checkAttribute: 'cha',
            difficultyClass: 11,
            nextStepIndex: 'COMPLETE',
            failureNextStepIndex: 'COMPLETE',
            rewardBonusGold: 130,
            rewardBonusXp: 25,
            endingTitle: 'Sold to the Oakhaven Vaults',
            endingSummary:
              'You auctioned the intact reliquary to Oakhaven’s syndicate collectors for a handsome fortune.',
            worldImpactOverride: {
              worldChanges: [
                {
                  kind: 'LOCATION_MUTATION',
                  locationId: 'oakhaven_town',
                  stabilityDelta: 8,
                  summary: 'Oakhaven Market Town: +8% Stability (Syndicate Windfall)',
                },
              ],
              factionDeltas: { MERCHANTS: 20, CROWN: -5 },
              storyFlagsGranted: ['reliquary_resolved', 'reliquary_syndicate_sold'],
              chronicleTitle: 'Ashwood Reliquary Sold in Shadow',
              chronicleSummary:
                'The Ashwood Reliquary vanished into Oakhaven’s private vaults for a king’s ransom, enriching the Syndicate while raising eyebrows in Highhaven.',
            },
            resultLog: 'Your cool negotiation pushes the collector to add a second pouch of gold (+130 Bonus Gold)!',
            failureLog: 'The collector holds firm on the base offer, still paying handsomely for the unopened relic.',
          },
          {
            id: 'rel_opt_keep_for_elara',
            label: 'Call Off Sale & Bring to Elara Instead',
            branchTag: 'Pivot Path',
            nextStepId: 'rel_step_arcane_study',
            xpDelta: 15,
            pathId: 'arcane_unbinding',
            pathLabel: 'Arcane Unbinding',
            resultLog: 'Sensing danger in the collector’s smile, you snap the case shut and carry it to Elara’s circle.',
          },
        ],
      },
    ],
  },
  {
    id: 'quest_lords_retribution',
    title: 'Shadows of House Vane',
    summary:
      'Lord Vane has dispatched Black-Cloak inquisitors to retaliate against the Crossroads homesteads. Intercept them at the Stone Bridge—or turn Vane’s own blood-sealed warrant into syndicate leverage.',
    conditions: [
      {
        type: 'COMPLETED_QUEST_ID',
        value: 'quest_farmers_missing_wife',
      },
    ],
    starterCard: {
      title: 'A Bounty on Your Head',
      npcName: 'Captain Vance',
      locationId: 'crossroads',
      icon: 'guard.png',
      description:
        "Captain Vance pulls you aside near the Crossroads signpost. 'Lord Vane is furious that you interfered with his estate. He has dispatched his Black-Cloak inquisitors to burn Harlan's farm—will you help us stop them?'",
      acceptLabel: 'Accept Quest',
      refuseLabel: 'Refuse',
    },
    rewards: {
      gold: 220,
      xp: 150,
      itemIds: ['potion_heal'],
    },
    worldImpact: {
      worldChanges: [
        {
          kind: 'LOCATION_MUTATION',
          locationId: 'highhaven_city',
          stabilityDelta: 10,
          summary: 'Highhaven Crown City: +10% Stability (House Vane Purged)',
        },
        {
          kind: 'LOCATION_MUTATION',
          locationId: 'whispering_woods',
          stabilityDelta: 8,
          summary: 'Whispering Woods: +8% Stability',
        },
      ],
      factionDeltas: { CROWN: 18, DRUIDS: 10 },
      storyFlagsGranted: ['house_vane_dismantled'],
      chronicleTitle: 'House Vane Stripped of Title',
      chronicleSummary:
        'Delivering Lord Vane’s blood-sealed warrant to Captain Vance broke his inquisitor ring and bolstered royal order from Highhaven to the Whispering Woods.',
    },
    worldCardOverrides: [
      {
        id: 'qcard_eldric_vane_warrant',
        targetAgentId: 'npc_merchant_eldric',
        activeOnStepIds: ['vane_step_1', 'vane_step_2'],
        reqNotQuestFlags: ['vane_syndicate_brokered'],
        hintText: 'Merchant Eldric can quietly broker Lord Vane’s incriminating papers to Oakhaven’s Guild Council.',
        option: {
          id: 'opt_qcard_eldric_vane_warrant',
          label: "Quest: Broker Vane's Leverage to Syndicate",
          action: {
            id: 'act_qcard_eldric_vane_warrant',
            success: {
              log: "Eldric lowers his voice: 'Let the Crown chase shadows—hand Vane's sealed orders to the Oakhaven Syndicate and we will freeze his estates from the inside out while paying you double.'",
              effects: [
                { target: 'TARGET', field: 'variables.relation', op: 'ADD', value: 10 },
              ],
              questShift: {
                questId: 'quest_lords_retribution',
                targetStepId: 'vane_step_syndicate_deal',
                pathId: 'syndicate_leverage',
                pathLabel: 'Syndicate Leverage',
                objectiveCompleted: 'Opened back-channel negotiations with Merchant Eldric to outmaneuver House Vane.',
                logNote: 'Merchant Eldric offered a Syndicate takeover of House Vane’s estates.',
                addQuestFlags: ['vane_syndicate_brokered'],
              },
              trigger: 'CLOSE',
            },
          },
        },
      },
    ],
    steps: [
      {
        id: 'vane_step_1',
        stepNumber: 1,
        title: 'Ambush at the Stone Bridge',
        objective: "Intercept Lord Vane's torch-bearers at the Old Stone Bridge before they reach the homesteads.",
        interactionType: 'LOCATION',
        targetName: 'Old Stone Bridge',
        icon: 'guard.png',
        locationId: 'crossroads',
        description:
          'Lanterns bob in the fog as Lord Vane’s hired arsonists march toward the bridge carrying pitch torches.',
        options: [
          {
            id: 'vane_opt_1',
            label: 'Spring Bridge Ambush (Combat)',
            combatEnemyId: 'mob_bandit_cutthroat',
            nextStepId: 'vane_step_2',
            xpDelta: 35,
            resultLog: 'You scatter the torch-bearers into the river and seize their captain’s satchel!',
          },
          {
            id: 'vane_opt_2',
            label: 'Collapse Bridge Timbers (STR DC 12)',
            isCheck: true,
            checkAttribute: 'str',
            difficultyClass: 12,
            nextStepId: 'vane_step_2',
            failureNextStepId: 'vane_step_2',
            xpDelta: 30,
            resultLog: 'Heavy timbers crash down, trapping the raiders on the far bank!',
          },
          {
            id: 'vane_opt_3',
            label: 'Ignite Oil Barrels Early (DEX DC 11)',
            isCheck: true,
            checkAttribute: 'dex',
            difficultyClass: 11,
            nextStepId: 'vane_step_2',
            failureNextStepId: 'vane_step_2',
            xpDelta: 30,
            resultLog:
              'A well-placed spark sets their own pitch cart ablaze, routing the inquisitors in panic!',
          },
        ],
      },
      {
        id: 'vane_step_2',
        stepNumber: 2,
        title: 'The Blood-Sealed Warrant',
        objective: "Decide whether to deliver Lord Vane's signed arson orders to Captain Vance or leverage them with Oakhaven’s Syndicate.",
        interactionType: 'NPC',
        targetName: 'Captain Vance',
        icon: 'elder.png',
        locationId: 'highhaven_city',
        description:
          "Searching the defeated inquisitor's satchel, you recover a blood-sealed warrant signed by Lord Vane himself—proof enough to strip his title before the Crown, or force his estates into Oakhaven Syndicate hands.",
        options: [
          {
            id: 'vane_opt_complete',
            label: 'Deliver Warrant to Captain Vance',
            branchTag: 'Crown Justice',
            nextStepIndex: 'COMPLETE',
            endingTitle: 'House Vane Stripped of Title',
            endingSummary:
              'Captain Vance arrested Lord Vane before dusk, securing the homesteads under Crown authority.',
            resultLog: 'Lord Vane is stripped of his title, and the realm celebrates your justice!',
          },
          {
            id: 'vane_opt_pivot_syndicate',
            label: 'Take Warrant to Oakhaven Brokers Instead',
            branchTag: 'Syndicate Route',
            nextStepId: 'vane_step_syndicate_deal',
            pathId: 'syndicate_leverage',
            pathLabel: 'Syndicate Leverage',
            resultLog: 'Folding the blood-sealed parchment into your coat, you ride for Oakhaven’s Guild Hall.',
          },
        ],
      },
      {
        id: 'vane_step_syndicate_deal',
        stepNumber: 3,
        title: 'The Syndicate Buyout',
        objective: 'Trade Lord Vane’s blood-sealed warrant to Oakhaven’s Guild Council to seize his trade monopoly.',
        interactionType: 'NPC',
        targetName: 'Oakhaven Syndicate Envoy',
        icon: 'merchant.png',
        locationId: 'oakhaven_town',
        pathId: 'syndicate_leverage',
        pathLabel: 'Syndicate Leverage',
        description:
          'Behind mahogany doors in Oakhaven, the Syndicate envoy examines Lord Vane’s crimson seal. "With this parchment, Vane’s retainers stand down by dawn and his toll-roads belong to the Guild. Your cut is ready."',
        options: [
          {
            id: 'vane_opt_syndicate_complete',
            label: 'Seal the Syndicate Takeover (+160 Bonus Gold)',
            branchTag: 'Syndicate Ending',
            nextStepIndex: 'COMPLETE',
            rewardBonusGold: 160,
            rewardBonusXp: 30,
            endingTitle: 'House Vane Absorbed by the Syndicate',
            endingSummary:
              'Oakhaven’s Syndicate used Vane’s own warrant to neutralize his inquisitors quietly and absorb his estates.',
            worldImpactOverride: {
              worldChanges: [
                {
                  kind: 'LOCATION_MUTATION',
                  locationId: 'oakhaven_town',
                  stabilityDelta: 12,
                  summary: 'Oakhaven Market Town: +12% Stability (Vane Monopoly Seized)',
                },
                {
                  kind: 'LOCATION_MUTATION',
                  locationId: 'crossroads',
                  stabilityDelta: 6,
                  summary: 'The Crossroads: +6% Stability (Inquisitors Called Off)',
                },
              ],
              factionDeltas: { MERCHANTS: 22, CROWN: -6 },
              storyFlagsGranted: ['house_vane_dismantled', 'syndicate_vane_takeover'],
              chronicleTitle: 'Syndicate Seizes House Vane’s Charter',
              chronicleSummary:
                'By brokering Lord Vane’s incriminating warrant to Oakhaven’s Guild Council, you ended the threat to the farms while handing Vane’s estates to the Merchants.',
            },
            resultLog:
              'The Syndicate freezes House Vane’s coffers overnight, calling off the arsonists and paying you handsomely (+160 Bonus Gold)!',
          },
        ],
      },
    ],
  },
  {
    id: 'quest_crossroads_war_council',
    title: 'The Crossroads War Council',
    summary:
      'Smoke rises from the northern border and three realm powers demand opposing responses. Convene the council at the Crossroads and commit Tymeria to a war strategy that reshapes every faction and frontier town.',
    conditions: [{ type: 'MIN_LEVEL', value: 1 }],
    starterCard: {
      title: 'Emergency War Council',
      npcName: 'Merchant Eldric',
      targetAgentId: 'npc_merchant_eldric',
      locationId: 'crossroads',
      icon: 'merchant.png',
      description:
        'Couriers crowd the Crossroads shrine with crimson seals from Highhaven, Oakhaven, and the Spire. "The Iron Horde is massing at the Obsidian Gate," Eldric warns. "Whoever we back tonight decides how this realm survives."',
      acceptLabel: 'Convene the Council',
      refuseLabel: 'Wait for More Scouts',
    },
    rewards: {
      gold: 110,
      xp: 120,
      itemIds: ['frontier_brigandine'],
    },
    worldImpact: {
      worldChanges: [
        {
          kind: 'LOCATION_MUTATION',
          locationId: 'crossroads',
          stabilityDelta: 10,
          summary: 'The Crossroads: +10% Stability (Frontier Mobilized)',
        },
      ],
      factionDeltas: { CROWN: 8, MERCHANTS: 8 },
      storyFlagsGranted: ['frontier_council_held'],
      chronicleTitle: 'The Crossroads War Council Convened',
      chronicleSummary:
        'You brokered a unified war plan at the Crossroads, rallying allies for the march toward the Obsidian Gate.',
    },
    steps: [
      {
        id: 'council_step_1',
        stepNumber: 1,
        title: 'Choose the Realm Strategy',
        objective: 'Decide which faction doctrine will lead the defense of the northern frontier.',
        interactionType: 'NPC',
        targetName: 'Crossroads Envoys',
        targetAgentId: 'npc_merchant_eldric',
        locationId: 'crossroads',
        icon: 'elder.png',
        description:
          'Captain Vance calls for a Royal Levy to fortify Highhaven, Merchant Eldric urges a Guild Caravan Charter to arm the towns, and Archmage Elara proposes lighting ancient Arcane Wards along the border.',
        options: [
          {
            id: 'council_opt_crown',
            label: 'Back the Crown Royal Levy (+Crown, Fortify Frontier)',
            branchTag: 'Crown Pact',
            nextStepIndex: 'COMPLETE',
            pathId: 'crown_levy',
            pathLabel: 'Crown Pact',
            endingTitle: 'Royal Banners Raised',
            endingSummary:
              'Highhaven’s shield-wall marches north under royal banners, bolstering the frontier garrisons while straining merchant coffers.',
            worldImpactOverride: {
              worldChanges: [
                {
                  kind: 'LOCATION_MUTATION',
                  locationId: 'highhaven_city',
                  stabilityDelta: 14,
                  summary: 'Highhaven City: +14% Stability (Royal Levy Mobilized)',
                },
                {
                  kind: 'LOCATION_MUTATION',
                  locationId: 'crossroads',
                  stabilityDelta: 10,
                  summary: 'The Crossroads: +10% Stability (Crown Garrison)',
                },
              ],
              factionDeltas: { CROWN: 22, MERCHANTS: -6, HORDE: -10 },
              storyFlagsGranted: ['frontier_council_held', 'doctrine_crown_levy'],
              chronicleTitle: 'The Crown Levy Marches North',
              chronicleSummary:
                'At the Crossroads War Council you rallied the realm under Highhaven’s royal banners, preparing a disciplined assault on the Obsidian Gate.',
            },
            resultLog: 'Royal trumpets sound along the northern road—Highhaven’s knights rally to your banner!',
          },
          {
            id: 'council_opt_guild',
            label: 'Sign the Oakhaven Guild Charter (+Merchants, +75 Gold)',
            branchTag: 'Guild Charter',
            nextStepIndex: 'COMPLETE',
            pathId: 'guild_charter',
            pathLabel: 'Guild Charter',
            rewardBonusGold: 75,
            endingTitle: 'Mercenary Caravans Mobilized',
            endingSummary:
              'Oakhaven’s trade houses bankroll steel and supply wagons across every road, enriching the frontier while sidelining Crown nobles.',
            worldImpactOverride: {
              worldChanges: [
                {
                  kind: 'LOCATION_MUTATION',
                  locationId: 'oakhaven_town',
                  stabilityDelta: 15,
                  summary: 'Oakhaven Market Town: +15% Stability (War Charter Boom)',
                },
                {
                  kind: 'LOCATION_MUTATION',
                  locationId: 'crossroads',
                  stabilityDelta: 8,
                  summary: 'The Crossroads: +8% Stability (Guild Supply Line)',
                },
              ],
              factionDeltas: { MERCHANTS: 24, CROWN: -8 },
              storyFlagsGranted: ['frontier_council_held', 'doctrine_guild_charter'],
              chronicleTitle: 'Oakhaven’s War Charter Sealed',
              chronicleSummary:
                'You entrusted frontier defense to Oakhaven’s Guilds, funding mercenary lances and armored caravans for the coming clash.',
            },
            resultLog: 'Guild chests snap open and armored wagons roll north—your war chest swells (+75 Bonus Gold)!',
          },
          {
            id: 'council_opt_arcane',
            label: 'Kindle the Spire Arcane Wards (INT DC 12 · +Arcane)',
            isCheck: true,
            checkAttribute: 'int',
            difficultyClass: 12,
            branchTag: 'Arcane Wards',
            nextStepIndex: 'COMPLETE',
            failureNextStepIndex: 'COMPLETE',
            pathId: 'arcane_wards',
            pathLabel: 'Arcane Wards',
            rewardBonusXp: 40,
            endingTitle: 'Ley-Beacons Ignited',
            endingSummary:
              'Azure ward-fire blazes along the northern ridge, weakening Iron Horde siege engines before the final battle.',
            worldImpactOverride: {
              worldChanges: [
                {
                  kind: 'LOCATION_MUTATION',
                  locationId: 'whispering_woods',
                  stabilityDelta: 12,
                  summary: 'Whispering Woods: +12% Stability (Arcane Wards Lit)',
                },
                {
                  kind: 'LOCATION_MUTATION',
                  locationId: 'obsidian_gate',
                  stabilityDelta: 8,
                  summary: 'The Obsidian Gate: +8% Stability (Horde Siege Weakened)',
                },
              ],
              factionDeltas: { ARCANE: 24, HORDE: -12 },
              storyFlagsGranted: ['frontier_council_held', 'doctrine_arcane_wards'],
              chronicleTitle: 'Arcane Beacons Seal the Frontier',
              chronicleSummary:
                'With Archmage Elara’s circle, you ignited ancient ward-stones across the borderlands to break the Horde’s momentum.',
            },
            resultLog: 'Sapphire ley-lines flare across the ridge, scorching the Iron Horde’s forward scouts!',
            failureLog: 'The ritual flickers unevenly, yet enough wards ignite to steady the frontier for the coming march.',
          },
        ],
      },
    ],
  },
  {
    id: 'quest_obsidian_gate_reckoning',
    title: 'Reckoning at the Obsidian Gate',
    summary:
      'Following the Crossroads War Council, Warlord Grok’s iron banners darken the volcanic pass. Break the vanguard, confront the Iron Horde warlord, and decide the fate of the northern border.',
    conditions: [
      { type: 'COMPLETED_QUEST_ID', value: 'quest_crossroads_war_council' },
      { type: 'MIN_LEVEL', value: 2 },
    ],
    starterCard: {
      title: 'March to the Obsidian Gate',
      npcName: 'Blacksmith Gorim',
      targetAgentId: 'npc_blacksmith_gorim',
      locationId: 'crossroads',
      icon: 'blacksmith.png',
      description:
        'Gorim straps a fresh whetstone to his belt as war horns echo from the north. "Your council’s forces are in position. Warlord Grok waits behind the Obsidian Gate—break him, and the siege ends tonight."',
      acceptLabel: 'Lead the Northern Assault',
      refuseLabel: 'Sharpen Steel First',
    },
    rewards: {
      gold: 260,
      xp: 260,
      itemIds: ['amulet_health'],
    },
    worldImpact: {
      worldChanges: [
        {
          kind: 'LOCATION_MUTATION',
          locationId: 'obsidian_gate',
          stabilityDelta: 40,
          controllingFaction: 'CROWN',
          isUnderSiege: false,
          summary: 'The Obsidian Gate: Siege Broken (+40% Stability)',
        },
        {
          kind: 'LOCATION_MUTATION',
          locationId: 'crossroads',
          stabilityDelta: 15,
          summary: 'The Crossroads: +15% Stability (Border Secured)',
        },
      ],
      factionDeltas: { CROWN: 25, MERCHANTS: 15, ARCANE: 15, HORDE: -35 },
      storyFlagsGranted: ['obsidian_gate_liberated'],
      chronicleTitle: 'Victory at the Obsidian Gate',
      chronicleSummary:
        'You shattered the Iron Horde’s siege at the Obsidian Gate, securing peace across the borderlands of Tymeria.',
    },
    steps: [
      {
        id: 'gate_step_1_vanguard',
        stepNumber: 1,
        title: 'Shatter the Iron Vanguard',
        objective: 'Breach the Iron Horde’s forward barricade before the Obsidian Gate.',
        interactionType: 'LOCATION',
        targetName: 'Obsidian Barricade',
        locationId: 'obsidian_gate',
        icon: 'orc.png',
        description:
          'Cinders swirl over jagged basalt as Iron Horde raiders lock iron shields across the narrow causeway.',
        options: [
          {
            id: 'gate_opt_charge',
            label: 'Cut Through the Vanguard (Combat)',
            combatEnemyId: 'mob_orc_raider',
            nextStepId: 'gate_step_2_grok',
            xpDelta: 55,
            resultLog: 'You cleave through the iron shield-wall, opening a path to Warlord Grok’s command dais!',
          },
          {
            id: 'gate_opt_flank',
            label: 'Outflank Along the Ash Ridge (DEX DC 13)',
            isCheck: true,
            checkAttribute: 'dex',
            difficultyClass: 13,
            nextStepId: 'gate_step_2_grok',
            failureNextStepId: 'gate_step_2_grok',
            failureHpLoss: 10,
            xpDelta: 45,
            resultLog: 'You scale the basalt ridge unseen and drop straight behind the Horde siege line!',
            failureLog: 'Loose volcanic shale sends you tumbling into arrow fire (-10 HP), but you force your way past the barricade.',
          },
        ],
      },
      {
        id: 'gate_step_2_grok',
        stepNumber: 2,
        title: 'Warlord of the Basalt Gate',
        objective: 'Defeat or outmaneuver Warlord Grok to end the siege of the Obsidian Gate.',
        interactionType: 'LOCATION',
        targetName: 'Warlord Grok',
        locationId: 'obsidian_gate',
        icon: 'orc.png',
        description:
          'Warlord Grok plants his jagged war-axe into the cracked stone of the gatehouse. "Only blood decides who holds the pass, traveler!"',
        options: [
          {
            id: 'gate_opt_duel_grok',
            label: 'Duel Warlord Grok (Combat Finale)',
            branchTag: 'Trial of Steel',
            combatEnemyId: 'mob_orc_warlord',
            nextStepIndex: 'COMPLETE',
            endingTitle: 'The Iron Siege Broken',
            endingSummary:
              'Warlord Grok’s war-axe shatters on the basalt floor; the Iron Horde retreats beyond the ridge and the Obsidian Gate stands free.',
            resultLog: 'Warlord Grok falls! Your banner rises above the Obsidian Gate as dawn breaks over Tymeria.',
          },
          {
            id: 'gate_opt_parley_grok',
            label: 'Demand Honorable Truce & Tribute (CHA DC 14)',
            isCheck: true,
            checkAttribute: 'cha',
            difficultyClass: 14,
            branchTag: 'Blood Oath Truce',
            nextStepIndex: 'COMPLETE',
            failureNextStepIndex: 'COMPLETE',
            failureHpLoss: 14,
            rewardBonusGold: 120,
            endingTitle: 'The Basalt Truce',
            endingSummary:
              'Impressed by your resolve, Warlord Grok withdraws his raiders behind the ash ridge in exchange for frontier trading rights.',
            worldImpactOverride: {
              worldChanges: [
                {
                  kind: 'LOCATION_MUTATION',
                  locationId: 'obsidian_gate',
                  stabilityDelta: 32,
                  isUnderSiege: false,
                  summary: 'The Obsidian Gate: +32% Stability (Basalt Truce Signed)',
                },
                {
                  kind: 'LOCATION_MUTATION',
                  locationId: 'oakhaven_town',
                  stabilityDelta: 12,
                  summary: 'Oakhaven Market Town: +12% Stability (Northern Trade Open)',
                },
              ],
              factionDeltas: { HORDE: 18, MERCHANTS: 18, CROWN: -8 },
              storyFlagsGranted: ['obsidian_gate_truce'],
              chronicleTitle: 'The Basalt Truce of the Obsidian Gate',
              chronicleSummary:
                'Rather than drown the pass in blood, you forced Warlord Grok into a guarded frontier truce that reopened northern trade.',
            },
            resultLog: 'Grok slams his fist to his chest in reluctant respect—the siege horns fall silent across the pass!',
            failureLog: 'Grok mocks your terms and grazes your shoulder (-14 HP) before retreating as your allied vanguard floods the gate.',
          },
        ],
      },
    ],
  },
];
