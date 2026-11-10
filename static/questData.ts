import { QuestDefinition } from '../types';

export const INITIAL_QUESTS: QuestDefinition[] = [
  {
    id: 'quest_farmers_missing_wife',
    title: "The Farmer's Missing Wife",
    summary:
      "Help Farmer Harlan track down his kidnapped wife Elspeth—following clues from an abandoned grain cart to a hidden bandit camp, rescuing caged prisoners, hunting a ruthless slave trader, infiltrating Lord Vane's estate, freeing Elspeth, and returning her safely home.",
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
      itemIds: ['health_potion'],
    },
    steps: [
      {
        id: 'step_1_abandoned_cart',
        stepNumber: 1,
        title: 'The Abandoned Grain Cart',
        objective: "Inspect the overturned cart on the Old Mill Road for clues to the raiders' trail.",
        interactionType: 'LOCATION',
        targetName: 'Old Mill Road — Ransacked Wagon',
        icon: 'bandit.png',
        description:
          "You arrive at a splintered grain cart lying in the ditch. Scattered wheat and a torn blue wool shawl—Elspeth's—hang from a briar bush. Deep iron-shod bootprints and horse tracks lead off the road into the pine ravine.",
        options: [
          {
            id: 'opt_step1_examine_tracks',
            label: 'Inspect Tracks & Shawl (WIS DC 10)',
            isCheck: true,
            checkAttribute: 'wis',
            difficultyClass: 10,
            nextStepIndex: 'NEXT',
            failureNextStepIndex: 'NEXT',
            xpDelta: 15,
            resultLog:
              'You spot red pine resin on a broken arrow shaft—confirming the raiders belong to the Ravine Brigands.',
            failureLog:
              'The mud obscures the finer details, but the main trail into the pine ravine remains clear.',
          },
          {
            id: 'opt_step1_follow_trail',
            label: 'Follow Trail into the Pines',
            nextStepIndex: 'NEXT',
            xpDelta: 10,
            resultLog: 'You pocket Elspeth’s torn shawl and press into the dark timberline.',
          },
          {
            id: 'opt_step1_search_wreckage',
            label: 'Salvage Wagon Lockbox (INT DC 10)',
            isCheck: true,
            checkAttribute: 'int',
            difficultyClass: 10,
            nextStepIndex: 'NEXT',
            failureNextStepIndex: 'NEXT',
            goldDelta: 20,
            xpDelta: 15,
            resultLog:
              'Beneath a false floorboard in the wrecked cart, you recover Harlan’s hidden pouch (+20g) before taking the trail!',
            failureLog:
              'The lockbox was already smashed open, so you head straight into the pine ravine.',
          },
          {
            id: 'opt_step1_scout_high_ground',
            label: 'Climb Mill Ridge for Vantage',
            nextStepIndex: 'NEXT',
            xpDelta: 12,
            resultLog:
              'From the ridge top, you spot distant woodsmoke rising deep within the pine ravine.',
          },
        ],
      },
      {
        id: 'step_2_bandit_camp_approach',
        stepNumber: 2,
        title: 'Smoke in the Whispering Pines',
        objective: 'Follow the wagon ruts through the forest ravine to locate the bandit camp.',
        interactionType: 'LOCATION',
        targetName: 'Whispering Woods Ravine',
        icon: 'wolf.png',
        description:
          'Woodsmoke curls between the pines ahead. Peering over a moss-covered ridge, you spot a timber stockade tucked inside a quarry hollow. Two iron-armored cages sit near the firepit, guarded by armed brigands.',
        options: [
          {
            id: 'opt_step2_scout_ridge',
            label: 'Creep Along Upper Ledge (DEX DC 11)',
            isCheck: true,
            checkAttribute: 'dex',
            difficultyClass: 11,
            nextStepIndex: 'NEXT',
            failureNextStepIndex: 'NEXT',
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
            nextStepIndex: 'NEXT',
            xpDelta: 10,
            resultLog: 'Weapon in hand, you descend the ravine trail toward the stockade.',
          },
          {
            id: 'opt_step2_climb_pine',
            label: 'Scout Sentry Rotation (WIS DC 10)',
            isCheck: true,
            checkAttribute: 'wis',
            difficultyClass: 10,
            nextStepIndex: 'NEXT',
            failureNextStepIndex: 'NEXT',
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
        objective: 'Neutralize or bypass the bandit sentries guarding the prisoner cages.',
        interactionType: 'NPC',
        targetName: 'Iron-Tooth Brigand Watchman',
        icon: 'bandit.png',
        description:
          'A scarred brigand leans against the stockade gate sharpening a notched cleaver while his partner counts stolen silver. Behind them, muffled cries echo from the timber cages.',
        options: [
          {
            id: 'opt_step3_storm_gate',
            label: 'Storm the Stockade (Combat)',
            combatEnemyId: 'mob_bandit_cutthroat',
            nextStepIndex: 'NEXT',
            goldDelta: 20,
            xpDelta: 25,
            resultLog: 'You clash blades with the Iron-Tooth sentry and clear the stockade yard!',
          },
          {
            id: 'opt_step3_smoke_diversion',
            label: 'Ignite Brush Diversion',
            nextStepIndex: 'NEXT',
            xpDelta: 15,
            resultLog:
              'Billowing smoke sends the sentries scrambling toward the horses, leaving the cages unguarded.',
          },
          {
            id: 'opt_step3_bluff_mercenary',
            label: 'Bluff as Hired Mercenary (CHA DC 11)',
            isCheck: true,
            checkAttribute: 'cha',
            difficultyClass: 11,
            nextStepIndex: 'NEXT',
            failureNextStepIndex: 'NEXT',
            goldDelta: 15,
            xpDelta: 25,
            resultLog:
              'The watchman buys your story, tosses you a share of silver (+15g), and wanders off to the ale barrel!',
            failureLog:
              'The sentry squints suspiciously, forcing you to knock him cold before he can sound the horn.',
          },
          {
            id: 'opt_step3_cut_alarm',
            label: 'Sabotage Alarm Bell (DEX DC 11)',
            isCheck: true,
            checkAttribute: 'dex',
            difficultyClass: 11,
            nextStepIndex: 'NEXT',
            failureNextStepIndex: 'NEXT',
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
        objective: 'Force open the bandit cages and rescue the captured prisoners.',
        interactionType: 'NPC',
        targetName: 'Caged Homesteaders',
        icon: 'guard.png',
        description:
          'Three bruised villagers rattle the bars of the prison wagon, pleading for release. However, Elspeth is not among them—her cell door hangs open with fresh manacle marks on the floor.',
        options: [
          {
            id: 'opt_step4_smash_lock',
            label: 'Shatter Padlock by Force (STR DC 11)',
            isCheck: true,
            checkAttribute: 'str',
            difficultyClass: 11,
            nextStepIndex: 'NEXT',
            failureNextStepIndex: 'NEXT',
            xpDelta: 20,
            resultLog:
              'With a thunderous strike, you shear the padlock in two and swing the cage doors wide!',
            failureLog:
              'The heavy lock dents under your blow before finally snapping open on the second heave.',
          },
          {
            id: 'opt_step4_pry_hinges',
            label: 'Lever the Cage Latch Open',
            nextStepIndex: 'NEXT',
            xpDelta: 12,
            resultLog: 'You wedge an iron spike into the hasp and pry the prison cage open.',
          },
          {
            id: 'opt_step4_pick_lock',
            label: 'Pick the Rusted Lock (DEX DC 10)',
            isCheck: true,
            checkAttribute: 'dex',
            difficultyClass: 10,
            nextStepIndex: 'NEXT',
            failureNextStepIndex: 'NEXT',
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
        objective: 'Learn where Elspeth was taken from the rescued prisoners.',
        interactionType: 'NPC',
        targetName: 'Marta the Miller (Rescued Prisoner)',
        icon: 'alchemist.png',
        description:
          "As the freed villagers rub their wrists, an older woman named Marta grabs your arm. 'You're looking for Harlan's wife, aren't you? A flesh-peddler named Varka paid the bandits gold for Elspeth less than an hour ago! His iron wagon rolled south toward the Sunken River Ford!'",
        options: [
          {
            id: 'opt_step5_pursue_varka',
            label: 'Vow to hunt down Varka and sprint for the river ford',
            nextStepIndex: 'NEXT',
            xpDelta: 20,
            resultLog:
              'You direct the freed prisoners safely back toward the road and sprint south after the slaver.',
          },
        ],
      },
      {
        id: 'step_6_tracking_slaver',
        stepNumber: 6,
        title: "On the Slave Trader's Trail",
        objective: "Track Varka's iron-wheeled caravan across the Sunken River Ford.",
        interactionType: 'LOCATION',
        targetName: 'Sunken River Ford',
        icon: 'goblin.png',
        description:
          'Rain begins to fall over the river reeds. Deep ruts carved by a heavy iron-barred wagon cut straight through the churning mudflats. In the distance, you hear the crack of a whip and the creak of axle-wheels.',
        options: [
          {
            id: 'opt_step6_ridge_cutoff',
            label: 'Sprint Across Rocky Bluff (CON DC 11)',
            isCheck: true,
            checkAttribute: 'con',
            difficultyClass: 11,
            nextStepIndex: 'NEXT',
            failureNextStepIndex: 'NEXT',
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
            nextStepIndex: 'NEXT',
            xpDelta: 15,
            resultLog: 'Splashing through the knee-deep ford, you close the distance on the caravan.',
          },
          {
            id: 'opt_step6_reed_ambush',
            label: 'Stalk Through High Reeds (DEX DC 11)',
            isCheck: true,
            checkAttribute: 'dex',
            difficultyClass: 11,
            nextStepIndex: 'NEXT',
            failureNextStepIndex: 'NEXT',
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
        objective: 'Interrogate Varka the slave trader to discover who purchased Elspeth.',
        interactionType: 'NPC',
        targetName: 'Varka the Flesh-Peddler',
        icon: 'merchant.png',
        description:
          "You bring the iron wagon to a halt. Varka—a gaunt man draped in oiled leather and brass rings—steps back in alarm, clutching a ledger. 'Hold your blade! The farmer's wife isn't in the wagon—I already delivered her to a private buyer!'",
        options: [
          {
            id: 'opt_step7_intimidate',
            label: 'Demand the Buyer’s Name (CHA DC 12)',
            isCheck: true,
            checkAttribute: 'cha',
            difficultyClass: 12,
            nextStepIndex: 'NEXT',
            failureNextStepIndex: 'NEXT',
            goldDelta: 25,
            xpDelta: 25,
            resultLog:
              "Varka trembles and surrenders his wax-sealed pass: 'Lord Vane! She's locked in the cellar of Lord Vane's estate!'",
            failureLog:
              "Varka's guard lunges, forcing a brief scuffle before Varka confesses: 'Lord Vane took her to his manor cellar!'",
          },
          {
            id: 'opt_step7_fight_guard',
            label: 'Defeat Varka’s Enforcer (Combat)',
            combatEnemyId: 'mob_bandit_cutthroat',
            nextStepIndex: 'NEXT',
            goldDelta: 30,
            xpDelta: 30,
            resultLog:
              "With his bodyguard defeated, Varka drops his ledger and signet pass—revealing Lord Vane's estate!",
          },
          {
            id: 'opt_step7_seize_ledger',
            label: 'Snatch Ledger & Signet Pass',
            nextStepIndex: 'NEXT',
            xpDelta: 15,
            resultLog:
              "You rip the ledger from Varka's hands. The final entry reads: 'One hostage delivered to Lord Vane's Manor cellar.'",
          },
          {
            id: 'opt_step7_bribe_driver',
            label: 'Bribe Wagon Driver for Pass (-15g)',
            nextStepIndex: 'NEXT',
            goldDelta: -15,
            xpDelta: 25,
            resultLog:
              'Varka’s terrified driver pockets your coin, hands over the manor service gate pass, and points toward Lord Vane’s hill estate.',
          },
        ],
      },
      {
        id: 'step_8_infiltrate_estate',
        stepNumber: 8,
        title: "Infiltrating Lord Vane's Estate",
        objective: "Breach the outer walls of Lord Vane's manor without raising the garrison.",
        interactionType: 'LOCATION',
        targetName: "Lord Vane's Walled Manor",
        icon: 'guard.png',
        description:
          'Torchlight glints off the wrought-iron spikes of Lord Vane’s hillside estate. Halberdiers patrol the front courtyard while a narrow service stair leads down toward the wine cellars beneath the keep.',
        options: [
          {
            id: 'opt_step8_scale_wall',
            label: 'Scale Ivy Stonework (DEX DC 12)',
            isCheck: true,
            checkAttribute: 'dex',
            difficultyClass: 12,
            nextStepIndex: 'NEXT',
            failureNextStepIndex: 'NEXT',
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
            nextStepIndex: 'NEXT',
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
            nextStepIndex: 'NEXT',
            failureNextStepIndex: 'NEXT',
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
            nextStepIndex: 'NEXT',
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
        objective: 'Overcome the cellar warden, unlock the iron door, and free Elspeth.',
        interactionType: 'NPC',
        targetName: 'Elspeth & The Manor Warden',
        icon: 'skeleton.png',
        description:
          'At the bottom of the damp stone stairs, a burly Manor Warden stands before a locked iron grate. Inside the cell, Elspeth looks up in astonishment as you emerge from the shadows.',
        options: [
          {
            id: 'opt_step9_fight_warden',
            label: 'Strike Down the Warden (Combat)',
            combatEnemyId: 'mob_bandit_cutthroat',
            nextStepIndex: 'NEXT',
            goldDelta: 25,
            xpDelta: 30,
            resultLog:
              'You fell the Manor Warden, snatch the heavy brass ring of keys, and unlock Elspeth’s cell!',
          },
          {
            id: 'opt_step9_ambush_warden',
            label: 'Trap Warden in Wine Vault',
            nextStepIndex: 'NEXT',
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
            nextStepIndex: 'NEXT',
            failureNextStepIndex: 'NEXT',
            goldDelta: 20,
            xpDelta: 30,
            resultLog:
              'Seeing Lord Vane’s bloodied signet, the warden drops his keyring and flees up the stairs!',
            failureLog:
              'The warden hesitates just long enough for you to disarm him and seize the cell keys.',
          },
        ],
      },
      {
        id: 'step_10_safe_return',
        stepNumber: 10,
        title: 'Homecoming at the Homestead',
        objective: 'Escort Elspeth safely back to Farmer Harlan to complete the quest.',
        interactionType: 'NPC',
        targetName: 'Farmer Harlan & Elspeth',
        icon: 'elder.png',
        description:
          "Dawn breaks over the fields as you guide Elspeth back down the lane. Farmer Harlan drops his pitchfork and runs forward, embracing his wife with tears of relief. 'You saved our family from ruin! Take everything we set aside—and may the realm remember your valor!'",
        options: [
          {
            id: 'opt_step10_complete',
            label: 'Accept Harlan’s heartfelt gratitude & complete the quest',
            nextStepIndex: 'COMPLETE',
            xpDelta: 25,
            resultLog:
              'You reunited Elspeth with Farmer Harlan and exposed the corruption at Lord Vane’s estate!',
          },
        ],
      },
    ],
  },
  {
    id: 'quest_lords_retribution',
    title: 'Shadows of House Vane',
    summary:
      'Having rescued Elspeth from Lord Vane’s cellar, confront the corrupt nobleman’s enforcers before they retaliate against the homesteads.',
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
        "Captain Vance pulls you aside near the Crossroads signpost. 'Lord Vane is furious that you freed the farmer's wife from his manor. He has dispatched his Black-Cloak inquisitors to burn Harlan's farm—will you help us intercept them?'",
      acceptLabel: 'Accept Quest',
      refuseLabel: 'Refuse',
    },
    rewards: {
      gold: 220,
      xp: 150,
      itemIds: ['health_potion'],
    },
    steps: [
      {
        id: 'vane_step_1',
        stepNumber: 1,
        title: 'Ambush at the Stone Bridge',
        objective: "Intercept Lord Vane's torch-bearers at the Old Stone Bridge.",
        interactionType: 'LOCATION',
        targetName: 'Old Stone Bridge',
        icon: 'guard.png',
        description:
          'Lanterns bob in the fog as Lord Vane’s hired arsonists march toward the bridge carrying pitch torches.',
        options: [
          {
            id: 'vane_opt_1',
            label: 'Spring Bridge Ambush (Combat)',
            combatEnemyId: 'mob_bandit_cutthroat',
            nextStepIndex: 'NEXT',
            xpDelta: 35,
            resultLog: 'You scatter the torch-bearers into the river!',
          },
          {
            id: 'vane_opt_2',
            label: 'Collapse Bridge Timbers (STR DC 12)',
            isCheck: true,
            checkAttribute: 'str',
            difficultyClass: 12,
            nextStepIndex: 'NEXT',
            failureNextStepIndex: 'NEXT',
            xpDelta: 30,
            resultLog: 'Heavy timbers crash down, trapping the raiders on the far bank!',
          },
          {
            id: 'vane_opt_3',
            label: 'Ignite Oil Barrels Early (DEX DC 11)',
            isCheck: true,
            checkAttribute: 'dex',
            difficultyClass: 11,
            nextStepIndex: 'NEXT',
            failureNextStepIndex: 'NEXT',
            xpDelta: 30,
            resultLog:
              'A well-placed spark sets their own pitch cart ablaze, routing the inquisitors in panic!',
          },
        ],
      },
      {
        id: 'vane_step_2',
        stepNumber: 2,
        title: 'The Royal Warrant',
        objective: "Deliver Vane's signed orders to Captain Vance to seal the nobleman's arrest.",
        interactionType: 'NPC',
        targetName: 'Captain Vance',
        icon: 'elder.png',
        description:
          "Searching the defeated inquisitor's satchel, you recover a blood-sealed warrant signed by Lord Vane himself—all the proof Captain Vance needs.",
        options: [
          {
            id: 'vane_opt_complete',
            label: 'Deliver Warrant to Captain Vance & Claim Bounty',
            nextStepIndex: 'COMPLETE',
            resultLog: 'Lord Vane is stripped of his title, and the realm celebrates your justice!',
          },
        ],
      },
    ],
  },
];
