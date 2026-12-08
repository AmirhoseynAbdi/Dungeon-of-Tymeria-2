import { Agent, Attribute, CharacterStats, EquipmentSlot, ItemDefinition } from '../types';
import { PackAssetThemeId, GOTHAM_GENERATED_ASSETS } from './gothamAssetPack';
import { statService } from './statService';
import type { SpotlightTargetId } from './tutorialService';

export type IntroStageKey =
  | 'discoveryCard'
  | 'skillCheckGear'
  | 'hudAndGear'
  | 'suitAndCombatDrill'
  | 'signalClimax'
  | 'campaignLaunch';

export type IntroStageMechanic =
  | 'CARD_SWIPE'
  | 'DICE_CHECK_GEAR'
  | 'EQUIP_GEAR_HUD'
  | 'SUIT_DRILL_COMBAT'
  | 'SIGNAL_CONSEQUENCE_MAP'
  | 'LAUNCH_CAMPAIGN';

export type IntroThemeTone = 'NOIR_BATCAVE' | 'ARCANE_CHRONICLE' | 'NEON_TACTICAL';
export type IntroGearIconKey = 'cowl' | 'belt' | 'suit' | 'weapon' | 'shield' | 'relic';
export type IntroMode = 'NEW_GAME' | 'REPLAY_SANDBOX' | 'EDITOR_PREVIEW';

export interface IntroStageMeta {
  index: number;
  key: IntroStageKey;
  mechanic: IntroStageMechanic;
  mechanicBadge: string;
  editorSummary: string;
}

export const INTRO_STAGE_ORDER: readonly IntroStageMeta[] = [
  {
    index: 0,
    key: 'discoveryCard',
    mechanic: 'CARD_SWIPE',
    mechanicBadge: 'Stage 1 · Hybrid Card Swipe',
    editorSummary: 'Inciting scene with a hybrid directional card that wakes the guide.',
  },
  {
    index: 1,
    key: 'skillCheckGear',
    mechanic: 'DICE_CHECK_GEAR',
    mechanicBadge: 'Stage 2 · D20 Check + Relic #1',
    editorSummary: 'Live D20 roll (with fail-forward override) to unlock and equip Relic #1.',
  },
  {
    index: 2,
    key: 'hudAndGear',
    mechanic: 'EQUIP_GEAR_HUD',
    mechanicBadge: 'Stage 3 · Hero HUD + Relic #2',
    editorSummary: 'Spotlights live vitals HUD while equipping Relic #2 and starter consumables.',
  },
  {
    index: 3,
    key: 'suitAndCombatDrill',
    mechanic: 'SUIT_DRILL_COMBAT',
    mechanicBadge: 'Stage 4 · Relic #3 + Combat Drill',
    editorSummary: 'Equips Relic #3 and runs a live 2-turn tactical sparring simulation.',
  },
  {
    index: 4,
    key: 'signalClimax',
    mechanic: 'SIGNAL_CONSEQUENCE_MAP',
    mechanicBadge: 'Stage 5 · Inciting Signal & Chaos',
    editorSummary: 'Interactive climax trigger showing faction & district reactions across the realm.',
  },
  {
    index: 5,
    key: 'campaignLaunch',
    mechanic: 'LAUNCH_CAMPAIGN',
    mechanicBadge: 'Stage 6 · Chronicle & Launch',
    editorSummary: 'Final briefing highlighting Quests, Story Tree, World Map, and Chronicle Log.',
  },
] as const;

export interface IntroCardChoice {
  id: string;
  direction: 'LEFT' | 'RIGHT' | 'UP' | 'DOWN';
  label: string;
  responseSpeaker: string;
  responseTitle: string;
  responseText: string;
}

export interface IntroGearGrant {
  itemId: string;
  displayName: string;
  slot: EquipmentSlot;
  subtitle: string;
  claimButtonLabel: string;
  iconKey: IntroGearIconKey;
}

export interface IntroConsumableGrant {
  itemId: string;
  quantity: number;
  displayName: string;
}

export interface IntroDrillMove {
  id: string;
  kind: 'strike' | 'gadget' | 'guard';
  label: string;
  resourceLabel: string;
  description: string;
  baseDamage: number;
  bonusDefense: number;
}

export interface IntroSignalReaction {
  id: string;
  factionName: string;
  district: string;
  tone: 'ALLY' | 'ALERT' | 'CHAOS' | 'MYSTERY';
  headline: string;
  detail: string;
}

export interface IntroStageBase {
  eyebrow: string;
  title: string;
  storyBeat: string;
  tipText: string;
  backdropUrl: string;
  guideName: string;
  guideTitle: string;
  guidePortrait: string;
  spotlightTarget: SpotlightTargetId;
  spotlightLabel: string;
}

export interface IntroDiscoveryCardStage extends IntroStageBase {
  cardName: string;
  cardPortrait: string;
  cardDialogue: string;
  choices: IntroCardChoice[];
}

export interface IntroSkillCheckGearStage extends IntroStageBase {
  checkTitle: string;
  attribute: Attribute;
  dc: number;
  successHeadline: string;
  successText: string;
  overrideHeadline: string;
  overrideText: string;
  gear: IntroGearGrant;
}

export interface IntroHudAndGearStage extends IntroStageBase {
  hudCallouts: { label: string; detail: string }[];
  gear: IntroGearGrant;
  bonusConsumables: IntroConsumableGrant[];
}

export interface IntroSuitAndDrillStage extends IntroStageBase {
  gear: IntroGearGrant;
  drillEnemyName: string;
  drillEnemyPortrait: string;
  drillEnemyMaxHp: number;
  drillEnemyTelegraph: string;
  drillVictoryText: string;
  moves: IntroDrillMove[];
}

export interface IntroSignalClimaxStage extends IntroStageBase {
  signalButtonLabel: string;
  signalIgnitedTitle: string;
  signalIgnitedSubtitle: string;
  chronicleEntry: string;
  reactions: IntroSignalReaction[];
}

export interface IntroCampaignLaunchStage extends IntroStageBase {
  launchButtonLabel: string;
  systemHighlights: { label: string; detail: string }[];
}

export interface IntroSequenceConfig {
  enabled: boolean;
  themeTone: IntroThemeTone;
  packTitle: string;
  stages: {
    discoveryCard: IntroDiscoveryCardStage;
    skillCheckGear: IntroSkillCheckGearStage;
    hudAndGear: IntroHudAndGearStage;
    suitAndCombatDrill: IntroSuitAndDrillStage;
    signalClimax: IntroSignalClimaxStage;
    campaignLaunch: IntroCampaignLaunchStage;
  };
}

export interface IntroSkillCheckResolution {
  roll: number;
  modifier: number;
  total: number;
  dc: number;
  passed: boolean;
  isCritSuccess: boolean;
  isCritFail: boolean;
  failForwardOverride: boolean;
}

export interface IntroDrillState {
  enemyHp: number;
  enemyMaxHp: number;
  heroShieldActive: boolean;
  turnsTaken: number;
  completed: boolean;
  lastSummary: string;
  lastDamageDealt: number;
  lastEnemyDamage: number;
}

export interface IntroSessionState {
  stageIndex: number;
  chosenCardOptionId: string | null;
  skillCheckResult: IntroSkillCheckResolution | null;
  claimedGearIds: string[];
  claimedConsumables: boolean;
  drillState: IntroDrillState;
  signalIgnited: boolean;
}

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));

// ============================================================================
// BUILT-IN PACK PRESETS (GOTHAM · TYMERIA · MARIO)
// ============================================================================

export const DEFAULT_GOTHAM_INTRO_CONFIG: IntroSequenceConfig = {
  enabled: true,
  themeTone: 'NOIR_BATCAVE',
  packTitle: 'Batman: Gotham Nocturne — Successor to the Mantle',
  stages: {
    discoveryCard: {
      eyebrow: 'Prologue 1 of 6 · Beneath Wayne Manor',
      title: 'The Cave Without a Bat',
      storyBeat:
        'Three weeks ago, Gotham watched Batman die in the collapse of Blackgate Pier. Tonight, fleeing syndicate gunfire in the storm, the limestone floor gave way beneath your boots—dropping you into a cavernous dark vault humming with dormant servers.',
      tipText:
        'Encounter Cards are the core of every district. Drag or swipe the card—or click a directional choice below—to interact with people, terminals, and threats.',
      backdropUrl: GOTHAM_GENERATED_ASSETS.asylumAlleyBg,
      guideName: 'Batcomputer Failsafe',
      guideTitle: 'Emergency Protocol · Offline 21 Days',
      guidePortrait: 'alfred.png',
      cardName: 'Dormant Batcomputer',
      cardPortrait: 'alfred.png',
      cardDialogue:
        'INTRUSION DETECTED. BIOMETRIC MATCH: NEGATIVE. EMERGENCY CONTINGENCY PROTOCOL "LAST KNIGHT" ENGAGING...',
      spotlightTarget: 'card-stage',
      spotlightLabel: 'Center Stage · Hybrid Encounter Cards & Directional Choices',
      choices: [
        {
          id: 'batcave_console',
          direction: 'RIGHT',
          label: 'Touch the Flickering Console',
          responseSpeaker: "Alfred's Emergency Hologram",
          responseTitle: 'Contingency Protocol: Last Knight',
          responseText:
            '"If you are hearing this, Master Bruce has fallen—and you have found what was never meant to be abandoned. Gotham tears itself apart tonight. If you have the nerve, the Cave will arm you."',
        },
        {
          id: 'batcave_case',
          direction: 'LEFT',
          label: 'Inspect the Empty Glass Vault',
          responseSpeaker: "Alfred's Emergency Hologram",
          responseTitle: 'An Empty Mantle Waits',
          responseText:
            '"A pale blue projection flickers beside the armored glass. \'Master Bruce knew a night might come when he could not return. The city needs a symbol before dawn—step closer.\'"',
        },
        {
          id: 'batcave_callout',
          direction: 'UP',
          label: 'Call Out Into the Shadows',
          responseSpeaker: "Alfred's Emergency Hologram",
          responseTitle: 'Only Ghosts Answer',
          responseText:
            '"Only the hum of backup turbines answers—until Alfred Pennyworth\'s emergency hologram materializes: \'No one is left down here, my friend. Only the Batcomputer... and the choice before you.\'"',
        },
      ],
    },
    skillCheckGear: {
      eyebrow: 'Prologue 2 of 6 · Claim the Cowl',
      title: 'Unlock the Biometric Cowl Vault',
      storyBeat:
        'Alfred\'s hologram gestures toward a reinforced titanium pedestal. Inside sits Batman\'s Tactical Cowl—neural voice scrambler, forensic optics, and Clocktower uplink intact. The Batcomputer demands a live composure and intellect lock before releasing the seal.',
      tipText:
        'D20 Skill Checks roll 1–20 plus your attribute modifier against a target Difficulty Class (DC). Even when a roll fails, Gotham stories branch forward with tense consequences rather than dead ends.',
      backdropUrl: GOTHAM_GENERATED_ASSETS.asylumAlleyBg,
      guideName: "Alfred's Hologram",
      guideTitle: 'Batcave Contingency AI',
      guidePortrait: 'alfred.png',
      spotlightTarget: 'stage',
      spotlightLabel: 'Live D20 Skill Check & Relic Unlock',
      checkTitle: 'Batcomputer Optical Calibration',
      attribute: 'int',
      dc: 11,
      successHeadline: 'Biometric Seal Disengaged',
      successText:
        'Your pulse holds steady as the cipher cascades across the glass. "Remarkable composure," Alfred murmurs. "The Cowl accepts your neural link. Put it on."',
      overrideHeadline: 'Emergency Heir Override Engaged',
      overrideText:
        'Sparks snap across the terminal as the vault resists—until Alfred overrides the lock manually. "No time for perfection. The city cannot wait; claim the Cowl anyway."',
      gear: {
        itemId: 'gotham_bat_cowl',
        displayName: 'Tactical Bat-Cowl',
        slot: 'head',
        subtitle: '+2 AC · +1 INT · +1 WIS · Forensic HUD & Voice Scrambler',
        claimButtonLabel: 'Claim & Equip Bat-Cowl',
        iconKey: 'cowl',
      },
    },
    hudAndGear: {
      eyebrow: 'Prologue 3 of 6 · Claim the Utility Belt',
      title: 'Arm the WayneTech Utility Belt',
      storyBeat:
        'As the Cowl seals over your brow, tactical readouts paint across your visor—Health (HP), Gadget Energy (MP), Stamina (STA), Armor Class (AC), and Credits. Below the console, a brass-plated Utility Belt slides forward packed with Cryo-Batarangs, Smoke Pellets, and a Trauma Kit.',
      tipText:
        'Watch your Hero HUD in the top-left corner: equipping gear and carrying consumables updates your AC, Energy, Stamina, and combat options immediately.',
      backdropUrl: GOTHAM_GENERATED_ASSETS.asylumAlleyBg,
      guideName: "Alfred's Hologram",
      guideTitle: 'Batcave Armory Telemetry',
      guidePortrait: 'alfred.png',
      spotlightTarget: 'hero-hud',
      spotlightLabel: 'Top-Left Hero HUD · Live HP, Gadget Energy, Stamina & AC',
      hudCallouts: [
        {
          label: 'Armor & Vitals',
          detail: 'HP keeps you standing; AC deflects incoming gunfire and blades.',
        },
        {
          label: 'Gadget Energy & Stamina',
          detail: 'MP powers WayneTech gadgets & EMPs; STA fuels martial strikes.',
        },
      ],
      gear: {
        itemId: 'gotham_utility_belt',
        displayName: 'WayneTech Utility Belt',
        slot: 'amulet',
        subtitle: '+1 DEX · +10 Max MP · +10 Max STA · Quick-Draw Rig',
        claimButtonLabel: 'Equip Utility Belt & Stock Gadgets',
        iconKey: 'belt',
      },
      bonusConsumables: [
        { itemId: 'gotham_cryo_batarang', quantity: 2, displayName: 'Cryo-Batarang ×2' },
        { itemId: 'gotham_smoke_pellet', quantity: 2, displayName: 'WayneTech Smoke Pellet ×2' },
        { itemId: 'gotham_trauma_kit', quantity: 1, displayName: 'Field Trauma Kit ×1' },
      ],
    },
    suitAndCombatDrill: {
      eyebrow: 'Prologue 4 of 6 · Claim the Batsuit & Combat Drill',
      title: 'Don the Kevlar Batsuit',
      storyBeat:
        'Hydraulic clamps hiss open as the armored Kevlar Nomex Batsuit rises from the central cylinder. "Armor alone will not save you in Crime Alley," Alfred warns, activating a hard-light Arkham Bruiser projection. "Equip the suit and finish a live combat drill."',
      tipText:
        'In combat, each side takes 1 Action per turn. Mix martial strikes (STA), WayneTech gadgets/abilities (MP), and Guard stances to break dangerous foes.',
      backdropUrl: GOTHAM_GENERATED_ASSETS.asylumAlleyBg,
      guideName: 'Batcomputer Combat Sim',
      guideTitle: 'Hard-Light Threat Projection',
      guidePortrait: 'alfred.png',
      spotlightTarget: 'card-stage',
      spotlightLabel: 'Live Tactical Drill · Armor, Strikes & Gadgets',
      gear: {
        itemId: 'gotham_kevlar_batsuit',
        displayName: 'Kevlar Nomex Batsuit',
        slot: 'body',
        subtitle: '+4 AC · +12 Max HP · +1 CON · Ballistic Weave',
        claimButtonLabel: 'Don Kevlar Batsuit',
        iconKey: 'suit',
      },
      drillEnemyName: 'Hologram: Arkham Bruiser',
      drillEnemyPortrait: 'bane.png',
      drillEnemyMaxHp: 20,
      drillEnemyTelegraph: 'Charging heavy pipe swing — brace or shatter its posture!',
      drillVictoryText:
        'The hard-light bruiser dissolves in blue static. "Suit integrity at 100%," the Batcomputer reports. "You move like a shadow already."',
      moves: [
        {
          id: 'drill_strike',
          kind: 'strike',
          label: 'Kinetic Counter-Strike',
          resourceLabel: '3 STA · Physical',
          description: 'Close the gap with a reinforced gauntlet blow scaled by STR/DEX.',
          baseDamage: 11,
          bonusDefense: 0,
        },
        {
          id: 'drill_gadget',
          kind: 'gadget',
          label: 'Cryo-Batarang Burst',
          resourceLabel: '4 MP · Cryo Gadget',
          description: 'Snap a WayneTech Cryo-Batarang to stagger armor and chill the target.',
          baseDamage: 12,
          bonusDefense: 1,
        },
        {
          id: 'drill_guard',
          kind: 'guard',
          label: 'Cape Parry & Riposte',
          resourceLabel: '0 Cost · +4 Guard',
          description: 'Absorb the incoming blow on Kevlar weave and punish the opening.',
          baseDamage: 7,
          bonusDefense: 4,
        },
      ],
    },
    signalClimax: {
      eyebrow: 'Prologue 5 of 6 · Announce the Return',
      title: 'Ignite the Bat-Signal',
      storyBeat:
        'Clad in the Cowl, Utility Belt, and Kevlar Batsuit, you ascend the hidden freight lift to the storm-lashed rooftop relay. The police floodlight sits dark and cracked. One switch will tell every cop, citizen, and lunatic in Gotham that Batman did not stay buried.',
      tipText:
        'Major choices send lasting shockwaves through Gotham\'s 4 Factions, 6 Districts, and the Story Tree. Watch how the city fractures the moment the Bat-Signal burns.',
      backdropUrl: GOTHAM_GENERATED_ASSETS.skylineBackdrop,
      guideName: "Alfred's Hologram",
      guideTitle: 'Cowl Comms Uplink · Live',
      guidePortrait: 'batman.png',
      spotlightTarget: 'game-menu',
      spotlightLabel: 'Top-Right Menu · World Map, Factions & Story Tree',
      signalButtonLabel: 'IGNITE THE BAT-SIGNAL',
      signalIgnitedTitle: 'THE BAT HAS RISEN OVER GOTHAM',
      signalIgnitedSubtitle:
        'A blazing silhouette splits the storm clouds above Midtown. Police scanners overload and Arkham frequencies erupt in pandemonium.',
      chronicleEntry:
        'Three weeks after Batman\'s death, an unknown successor entered the Batcave, claimed the Cowl, Utility Belt, and Kevlar Batsuit, and ignited the Bat-Signal—throwing Gotham\'s factions and rogues into immediate chaos.',
      reactions: [
        {
          id: 'react_gcpd',
          factionName: 'GCPD Central Precinct',
          district: 'Midtown Rooftop',
          tone: 'ALLY',
          headline: 'Commissioner Gordon Freezes in the Rain',
          detail:
            '"Impossible... I stood over his grave. Whoever just threw that switch, get to Midtown Plaza—now."',
        },
        {
          id: 'react_oracle',
          factionName: 'Wayne & Clocktower Grid',
          district: 'Wayne Tower',
          tone: 'MYSTERY',
          headline: 'Oracle Intercepts an Unknown Cowl Heartbeat',
          detail:
            '"Wait—the cowl transponder is live, but the biometrics aren\'t Bruce\'s. Who found the Cave?!"',
        },
        {
          id: 'react_syndicate',
          factionName: 'Iceberg Underworld Syndicate',
          district: 'Crime Alley',
          tone: 'ALERT',
          headline: 'Penguin Locks Down the Docks in Panic',
          detail:
            '"He\'s supposed to be dead! Double the guards at the Iceberg Lounge and put fifty grand on that impostor\'s head!"',
        },
        {
          id: 'react_arkham',
          factionName: 'Arkham Rogues & Breakout Cult',
          district: 'Ace Chemicals & Arkham',
          tone: 'CHAOS',
          headline: 'Joker & Scarecrow Unleash Midtown Chaos',
          detail:
            '"A brand-new Bat to break?! Hahaha! Prime the fear-toxin vats—let\'s see if the replacement bleeds like the original!"',
        },
      ],
    },
    campaignLaunch: {
      eyebrow: 'Prologue 6 of 6 · Enter Gotham',
      title: 'The Night Belongs to You',
      storyBeat:
        'Sirens wail from Midtown Plaza to Arkham Island. Alfred\'s voice crackles one final time over your cowl link: "Every ally will doubt you, and every monster will hunt you to prove you are a fraud. Forged by your choices—not Bruce\'s name—decide what kind of Batman Gotham gets tonight."',
      tipText:
        'Track active objectives in Quests, inspect branching consequences in Story Tree, travel districts on the World Map, and review every roll in the Chronicle Log.',
      backdropUrl: GOTHAM_GENERATED_ASSETS.skylineBackdrop,
      guideName: "Alfred's Hologram",
      guideTitle: 'Batcomputer Link Active',
      guidePortrait: 'batman.png',
      spotlightTarget: 'chronicle-log',
      spotlightLabel: 'Bottom-Right Chronicle Log · Live Rolls & City Consequences',
      launchButtonLabel: 'Step Into Gotham Midtown',
      systemHighlights: [
        {
          label: 'Midtown Crisis Active',
          detail: 'Meet Commissioner Gordon on the Midtown rooftop—he knows you are not the original Batman.',
        },
        {
          label: 'Consequence & Story Tree',
          detail: 'Save Harvey Dent, earn Oracle\'s trust, or rule through fear—every choice reshapes Gotham.',
        },
        {
          label: 'Replay Anytime',
          detail: 'Revisit this prologue or rules anytime via Menu → Replay Intro or Tutorials.',
        },
      ],
    },
  },
};

export const DEFAULT_TYMERIA_INTRO_CONFIG: IntroSequenceConfig = {
  enabled: true,
  themeTone: 'ARCANE_CHRONICLE',
  packTitle: 'Chronicles of Tymeria — Call of the Crossroads',
  stages: {
    discoveryCard: {
      eyebrow: 'Prologue 1 of 6 · The Crossroads Gate',
      title: 'War Drums Beyond the Obsidian Gate',
      storyBeat:
        'Smoke rises above the northern timberline as Iron Horde raiders probe the Crossroads watchfires. At the lantern-lit stone waypost, a weathered scout stumbles toward you clutching a sealed war-dispatch.',
      tipText:
        'Encounter Cards drive every region in Tymeria. Swipe or click a directional choice to parley, inspect, trade, or draw steel.',
      backdropUrl: '',
      guideName: 'Quartermaster Eldric',
      guideTitle: 'Crossroads Warden',
      guidePortrait: 'npc_eldric.png',
      cardName: 'Wounded Wayfarer Scout',
      cardPortrait: 'guard.png',
      cardDialogue:
        'Wait—traveler! The Iron Horde broke the northern bridge! Take this dispatch before the road closes!',
      spotlightTarget: 'card-stage',
      spotlightLabel: 'Center Stage · Encounter Card & Directional Choices',
      choices: [
        {
          id: 'tymeria_read',
          direction: 'RIGHT',
          label: 'Break the Wax Seal',
          responseSpeaker: 'Quartermaster Eldric',
          responseTitle: 'Royal Summons Verified',
          responseText:
            '"By the Sun Shrine—the King\'s marshal needs a champion at the Crossroads tonight. Come to the armory chest before the raiders arrive."',
        },
        {
          id: 'tymeria_aid',
          direction: 'LEFT',
          label: 'Steady the Wounded Scout',
          responseSpeaker: 'Quartermaster Eldric',
          responseTitle: 'A Steadfast Ally',
          responseText:
            '"Well met, traveler. Compassion is rarer than gold on these roads. Take what you need from the Warden\'s supply chest."',
        },
      ],
    },
    skillCheckGear: {
      eyebrow: 'Prologue 2 of 6 · D20 Skill Check',
      title: 'Unseal the Warden\'s Footlocker',
      storyBeat:
        'Eldric points to a rune-clasped chest left by the Citadel vanguard. Test your wit against the iron latch with a live D20 check to claim your first piece of frontier protection.',
      tipText:
        'D20 checks combine your base roll (1–20) with your attribute modifier against the target DC.',
      backdropUrl: '',
      guideName: 'Quartermaster Eldric',
      guideTitle: 'Crossroads Warden',
      guidePortrait: 'npc_eldric.png',
      spotlightTarget: 'stage',
      spotlightLabel: 'Live D20 Skill Check & Relic Unlock',
      checkTitle: 'Citadel Rune-Latch Check',
      attribute: 'wis',
      dc: 10,
      successHeadline: 'Rune Clasp Opens Cleanly',
      successText:
        'The amber ward clicks open without a scratch. Eldric nods approvingly: "Take the helm—it has turned goblin arrows before."',
      overrideHeadline: 'Iron Crowbar Override',
      overrideText:
        'The ward sparks stubbornly, so Eldric snaps the rusty pin with a wrench. "No ceremony needed—strap it on."',
      gear: {
        itemId: 'iron_helmet',
        displayName: 'Wayfarer Iron Helm',
        slot: 'head',
        subtitle: '+1 AC · Forged Citadel Headgear',
        claimButtonLabel: 'Claim & Equip Helm',
        iconKey: 'cowl',
      },
    },
    hudAndGear: {
      eyebrow: 'Prologue 3 of 6 · Hero HUD & Supplies',
      title: 'Check Your Vitals & Frontier Pack',
      storyBeat:
        'Before stepping into the wilds, review your live Hero HUD in the top-left corner. Claim Eldric\'s protective ward charm and travel draughts to prepare for ambushers.',
      tipText:
        'Your Hero HUD tracks HP, Mana (MP), Stamina (STA), Armor Class (AC), and Gold in real time.',
      backdropUrl: '',
      guideName: 'Alchemist Elara',
      guideTitle: 'Crossroads Apothecary',
      guidePortrait: 'npc_elara.png',
      spotlightTarget: 'hero-hud',
      spotlightLabel: 'Top-Left Hero HUD · Live HP, MP, STA & AC',
      hudCallouts: [
        {
          label: 'HP & Armor Class',
          detail: 'Higher AC deflects blows; potions and shrines restore lost HP.',
        },
        {
          label: 'Mana & Stamina',
          detail: 'Spend MP for arcane spells and STA for martial combat techniques.',
        },
      ],
      gear: {
        itemId: 'amulet_health',
        displayName: 'Warden\'s Vitality Charm',
        slot: 'amulet',
        subtitle: '+5 Max HP · Protective Frontier Talisman',
        claimButtonLabel: 'Equip Charm & Pack Draughts',
        iconKey: 'belt',
      },
      bonusConsumables: [
        { itemId: 'potion_heal_minor', quantity: 2, displayName: 'Minor Healing Potion ×2' },
        { itemId: 'potion_mana_minor', quantity: 1, displayName: 'Minor Mana Potion ×1' },
      ],
    },
    suitAndCombatDrill: {
      eyebrow: 'Prologue 4 of 6 · Armor & Sparring Drill',
      title: 'Strap On Frontier Armor',
      storyBeat:
        'A goblin scout lunges from the treeline to test the Crossroads perimeter! Equip your reinforced cuirass and run a quick turn-based clash.',
      tipText:
        'Combat alternates strictly 1 Action per Turn. Combine weapon strikes, spells, and Guard stances.',
      backdropUrl: '',
      guideName: 'Quartermaster Eldric',
      guideTitle: 'Crossroads Warden',
      guidePortrait: 'npc_eldric.png',
      spotlightTarget: 'card-stage',
      spotlightLabel: 'Live Tactical Drill · Combat Actions',
      gear: {
        itemId: 'leather_armor',
        displayName: 'Reinforced Frontier Armor',
        slot: 'body',
        subtitle: '+2 AC · Hardened Brigandine',
        claimButtonLabel: 'Equip Frontier Armor',
        iconKey: 'suit',
      },
      drillEnemyName: 'Iron Horde Scout',
      drillEnemyPortrait: 'goblin.png',
      drillEnemyMaxHp: 18,
      drillEnemyTelegraph: 'Lunging with a jagged cleaver — strike or brace!',
      drillVictoryText:
        'The goblin scout retreats into the brush, leaving the road clear. "Well fought!" Eldric calls out.',
      moves: [
        {
          id: 'tymeria_strike',
          kind: 'strike',
          label: 'Steel Slash',
          resourceLabel: '3 STA · Melee',
          description: 'Deliver a disciplined blade strike scaled by STR/DEX.',
          baseDamage: 10,
          bonusDefense: 0,
        },
        {
          id: 'tymeria_spell',
          kind: 'gadget',
          label: 'Arcane Spark',
          resourceLabel: '4 MP · Spell',
          description: 'Loose a crackling bolt of fire scaled by INT.',
          baseDamage: 11,
          bonusDefense: 1,
        },
        {
          id: 'tymeria_guard',
          kind: 'guard',
          label: 'Shield Brace',
          resourceLabel: '0 Cost · +4 Guard',
          description: 'Deflect the incoming blow and counter cleanly.',
          baseDamage: 6,
          bonusDefense: 4,
        },
      ],
    },
    signalClimax: {
      eyebrow: 'Prologue 5 of 6 · Light the Watchfire',
      title: 'Sound the Crossroads Beacon',
      storyBeat:
        'With the scout repelled, the Crossroads signal brazier awaits your torch. Lighting it rallies the realm\'s factions and warns neighboring settlements.',
      tipText:
        'Your actions shift diplomatic standing across Tymeria\'s factions and unlock Story Tree focuses.',
      backdropUrl: '',
      guideName: 'Quartermaster Eldric',
      guideTitle: 'Crossroads Warden',
      guidePortrait: 'npc_eldric.png',
      spotlightTarget: 'game-menu',
      spotlightLabel: 'Top-Right Menu · World Map, Factions & Story Tree',
      signalButtonLabel: 'LIGHT THE WATCHFIRE',
      signalIgnitedTitle: 'THE CROSSROADS BEACON BURNS',
      signalIgnitedSubtitle:
        'Amber flames rise into the twilight sky, calling allies and foes alike toward the Crossroads.',
      chronicleEntry:
        'A new champion lit the Crossroads Watchfire, rallying the Crown, Merchant Guild, and Arcane Conclave against the encroaching Iron Horde.',
      reactions: [
        {
          id: 'tymeria_r1',
          factionName: 'Kingdom of Tymeria',
          district: 'Highhaven Citadel',
          tone: 'ALLY',
          headline: 'Citadel Watchtowers Answer the Flame',
          detail: 'Royal patrols tighten their perimeter and dispatch scouts to the Crossroads.',
        },
        {
          id: 'tymeria_r2',
          factionName: 'Merchant Guild',
          district: 'Oakhaven Market',
          tone: 'MYSTERY',
          headline: 'Caravans Seek Armed Escorts',
          detail: 'Quartermasters raise supply bounties along the northern roads.',
        },
        {
          id: 'tymeria_r3',
          factionName: 'Iron Horde Raiders',
          district: 'Obsidian Pass',
          tone: 'CHAOS',
          headline: 'Warlord Banners Advance',
          detail: 'Raiding packs howl across the valley, eager to test the beacon\'s defender.',
        },
      ],
    },
    campaignLaunch: {
      eyebrow: 'Prologue 6 of 6 · Begin Your Chronicle',
      title: 'Step Into the Crossroads',
      storyBeat:
        'Your gear is strapped, your watchfire burns, and the roads of Tymeria stretch open before you. Trade, brew potions, forge alliances, and carve your legend.',
      tipText:
        'Open the Chronicle Log, Quest Journal, Story Tree, or World Map anytime from the HUD.',
      backdropUrl: '',
      guideName: 'Quartermaster Eldric',
      guideTitle: 'Crossroads Warden',
      guidePortrait: 'npc_eldric.png',
      spotlightTarget: 'chronicle-log',
      spotlightLabel: 'Bottom-Right Chronicle Log · Live Rolls & Realm History',
      launchButtonLabel: 'Begin Adventure',
      systemHighlights: [
        {
          label: 'Living Location Decks',
          detail: 'Every village, ruin, and road holds townsfolk, shrines, resources, and monsters.',
        },
        {
          label: 'Quests & Story Tree',
          detail: 'Take branching D20 quests and claim Story Tree focuses to reshape Tymeria.',
        },
        {
          label: 'Replay Anytime',
          detail: 'Revisit this prologue or the rules guide anytime from Menu → Replay Intro.',
        },
      ],
    },
  },
};

export function getDefaultIntroConfigForTheme(theme: PackAssetThemeId): IntroSequenceConfig {
  if (theme === 'gotham') {
    return clone(DEFAULT_GOTHAM_INTRO_CONFIG);
  }
  return clone(DEFAULT_TYMERIA_INTRO_CONFIG);
}

/**
 * Pure normalizer: fills missing fields from the theme default while preserving all custom designer edits.
 */
export function normalizeIntroConfig(
  raw: Partial<IntroSequenceConfig> | null | undefined,
  theme: PackAssetThemeId = 'default'
): IntroSequenceConfig {
  const fallback = getDefaultIntroConfigForTheme(theme);
  if (!raw || typeof raw !== 'object') {
    return fallback;
  }

  const rawStages = raw.stages || ({} as Partial<IntroSequenceConfig['stages']>);

  const discoveryChoices =
    Array.isArray(rawStages.discoveryCard?.choices) && rawStages.discoveryCard.choices.length > 0
      ? rawStages.discoveryCard.choices.slice(0, 4).map((c, idx) => ({
          id: c.id || `intro_choice_${idx + 1}`,
          direction: c.direction || 'RIGHT',
          label: c.label || fallback.stages.discoveryCard.choices[0].label,
          responseSpeaker: c.responseSpeaker || fallback.stages.discoveryCard.guideName,
          responseTitle: c.responseTitle || 'Discovery',
          responseText: c.responseText || fallback.stages.discoveryCard.choices[0].responseText,
        }))
      : fallback.stages.discoveryCard.choices;

  const drillMoves =
    Array.isArray(rawStages.suitAndCombatDrill?.moves) && rawStages.suitAndCombatDrill.moves.length > 0
      ? rawStages.suitAndCombatDrill.moves.slice(0, 3).map((m, idx) => ({
          id: m.id || `drill_move_${idx + 1}`,
          kind: m.kind || (idx === 0 ? 'strike' : idx === 1 ? 'gadget' : 'guard'),
          label: m.label || fallback.stages.suitAndCombatDrill.moves[idx % 3].label,
          resourceLabel: m.resourceLabel || fallback.stages.suitAndCombatDrill.moves[idx % 3].resourceLabel,
          description: m.description || fallback.stages.suitAndCombatDrill.moves[idx % 3].description,
          baseDamage: Number.isFinite(Number(m.baseDamage)) ? Math.max(1, Number(m.baseDamage)) : 9,
          bonusDefense: Number.isFinite(Number(m.bonusDefense)) ? Math.max(0, Number(m.bonusDefense)) : 0,
        }))
      : fallback.stages.suitAndCombatDrill.moves;

  const signalReactions =
    Array.isArray(rawStages.signalClimax?.reactions) && rawStages.signalClimax.reactions.length > 0
      ? rawStages.signalClimax.reactions.slice(0, 4).map((r, idx) => ({
          id: r.id || `signal_reaction_${idx + 1}`,
          factionName: r.factionName || `Faction ${idx + 1}`,
          district: r.district || 'City District',
          tone: r.tone || 'ALERT',
          headline: r.headline || 'Citywide Alert',
          detail: r.detail || 'Factions scramble in response.',
        }))
      : fallback.stages.signalClimax.reactions;

  return {
    enabled: raw.enabled !== undefined ? Boolean(raw.enabled) : fallback.enabled,
    themeTone: raw.themeTone || fallback.themeTone,
    packTitle: typeof raw.packTitle === 'string' && raw.packTitle.trim() ? raw.packTitle : fallback.packTitle,
    stages: {
      discoveryCard: {
        ...fallback.stages.discoveryCard,
        ...(rawStages.discoveryCard || {}),
        choices: discoveryChoices,
      },
      skillCheckGear: {
        ...fallback.stages.skillCheckGear,
        ...(rawStages.skillCheckGear || {}),
        dc: Number.isFinite(Number(rawStages.skillCheckGear?.dc))
          ? Math.max(5, Math.min(25, Math.round(Number(rawStages.skillCheckGear?.dc))))
          : fallback.stages.skillCheckGear.dc,
        gear: {
          ...fallback.stages.skillCheckGear.gear,
          ...(rawStages.skillCheckGear?.gear || {}),
        },
      },
      hudAndGear: {
        ...fallback.stages.hudAndGear,
        ...(rawStages.hudAndGear || {}),
        hudCallouts:
          Array.isArray(rawStages.hudAndGear?.hudCallouts) && rawStages.hudAndGear.hudCallouts.length > 0
            ? rawStages.hudAndGear.hudCallouts
            : fallback.stages.hudAndGear.hudCallouts,
        gear: {
          ...fallback.stages.hudAndGear.gear,
          ...(rawStages.hudAndGear?.gear || {}),
        },
        bonusConsumables: Array.isArray(rawStages.hudAndGear?.bonusConsumables)
          ? rawStages.hudAndGear.bonusConsumables
          : fallback.stages.hudAndGear.bonusConsumables,
      },
      suitAndCombatDrill: {
        ...fallback.stages.suitAndCombatDrill,
        ...(rawStages.suitAndCombatDrill || {}),
        drillEnemyMaxHp: Number.isFinite(Number(rawStages.suitAndCombatDrill?.drillEnemyMaxHp))
          ? Math.max(10, Math.min(80, Math.round(Number(rawStages.suitAndCombatDrill?.drillEnemyMaxHp))))
          : fallback.stages.suitAndCombatDrill.drillEnemyMaxHp,
        gear: {
          ...fallback.stages.suitAndCombatDrill.gear,
          ...(rawStages.suitAndCombatDrill?.gear || {}),
        },
        moves: drillMoves,
      },
      signalClimax: {
        ...fallback.stages.signalClimax,
        ...(rawStages.signalClimax || {}),
        reactions: signalReactions,
      },
      campaignLaunch: {
        ...fallback.stages.campaignLaunch,
        ...(rawStages.campaignLaunch || {}),
        systemHighlights:
          Array.isArray(rawStages.campaignLaunch?.systemHighlights) &&
          rawStages.campaignLaunch.systemHighlights.length > 0
            ? rawStages.campaignLaunch.systemHighlights
            : fallback.stages.campaignLaunch.systemHighlights,
      },
    },
  };
}

// ============================================================================
// PURE INTRO RUNTIME STATE MACHINE & RESOLVERS
// ============================================================================

export function createInitialIntroSessionState(config: IntroSequenceConfig): IntroSessionState {
  const maxHp = Math.max(10, config.stages.suitAndCombatDrill.drillEnemyMaxHp || 20);
  return {
    stageIndex: 0,
    chosenCardOptionId: null,
    skillCheckResult: null,
    claimedGearIds: [],
    claimedConsumables: false,
    drillState: {
      enemyHp: maxHp,
      enemyMaxHp: maxHp,
      heroShieldActive: false,
      turnsTaken: 0,
      completed: false,
      lastSummary: '',
      lastDamageDealt: 0,
      lastEnemyDamage: 0,
    },
    signalIgnited: false,
  };
}

/**
 * Pure D20 fail-forward resolver for Stage 2.
 * Always unlocks the vault (either cleanly on pass or via Emergency Override on fail)
 * so new players experience real D20 math without ever getting soft-locked.
 */
export function resolveIntroSkillCheck(
  rawRoll: number,
  attributeValue: number,
  dc: number
): IntroSkillCheckResolution {
  const roll = Math.max(1, Math.min(20, Math.round(rawRoll)));
  const modifier = Math.floor((attributeValue - 10) / 2);
  const total = roll + modifier;
  const isCritSuccess = roll === 20;
  const isCritFail = roll === 1;
  const passed = isCritSuccess || (!isCritFail && total >= dc);
  return {
    roll,
    modifier,
    total,
    dc,
    passed,
    isCritSuccess,
    isCritFail,
    failForwardOverride: !passed,
  };
}

/**
 * Pure combat drill resolver for Stage 4.
 * Runs a crisp 2-beat sparring exchange with armor mitigation and clear feedback.
 */
export function resolveIntroDrillTurn(
  current: IntroDrillState,
  move: IntroDrillMove,
  heroStats: Pick<CharacterStats, 'str' | 'dex' | 'int' | 'ac'>
): IntroDrillState {
  if (current.completed) return current;

  const strMod = Math.floor(((heroStats.str || 10) - 10) / 2);
  const dexMod = Math.floor(((heroStats.dex || 10) - 10) / 2);
  const intMod = Math.floor(((heroStats.int || 10) - 10) / 2);

  const statBonus =
    move.kind === 'gadget'
      ? Math.max(0, intMod + 1)
      : move.kind === 'guard'
        ? Math.max(0, dexMod)
        : Math.max(0, Math.max(strMod, dexMod) + 1);

  const damageDealt = Math.max(4, Math.round(move.baseDamage + statBonus));
  const nextEnemyHp = Math.max(0, current.enemyHp - damageDealt);
  const nextTurns = current.turnsTaken + 1;

  // Complete cleanly when enemy drops to 0 HP OR after 2 decisive tactical beats so pacing stays snappy
  const isFinished = nextEnemyHp <= 0 || nextTurns >= 2;
  const finalEnemyHp = isFinished ? 0 : nextEnemyHp;

  const effectiveAc = (heroStats.ac || 12) + move.bonusDefense;
  const incomingRaw = 8;
  const mitigated = Math.max(0, incomingRaw - Math.floor(effectiveAc / 3));
  const enemyDamage = isFinished ? 0 : move.kind === 'guard' ? Math.max(0, mitigated - 2) : mitigated;

  const summary = isFinished
    ? `${move.label} lands for ${damageDealt} DMG — hologram destabilized and neutralized!`
    : `${move.label} deals ${damageDealt} DMG (${finalEnemyHp}/${current.enemyMaxHp} HP left). Suit absorbs counter-blow (${enemyDamage} grazed, AC ${effectiveAc}).`;

  return {
    enemyHp: finalEnemyHp,
    enemyMaxHp: current.enemyMaxHp,
    heroShieldActive: move.kind === 'guard',
    turnsTaken: nextTurns,
    completed: isFinished,
    lastSummary: summary,
    lastDamageDealt: damageDealt,
    lastEnemyDamage: enemyDamage,
  };
}

/**
 * Pure stage gate check: confirms the player completed the stage's interactive milestone before advancing.
 */
export function canAdvanceIntroStage(
  stageIndex: number,
  session: IntroSessionState,
  config: IntroSequenceConfig
): boolean {
  switch (stageIndex) {
    case 0:
      return Boolean(session.chosenCardOptionId);
    case 1:
      return Boolean(
        session.skillCheckResult &&
          session.claimedGearIds.includes(config.stages.skillCheckGear.gear.itemId)
      );
    case 2:
      return session.claimedGearIds.includes(config.stages.hudAndGear.gear.itemId);
    case 3:
      return (
        session.claimedGearIds.includes(config.stages.suitAndCombatDrill.gear.itemId) &&
        session.drillState.completed
      );
    case 4:
      return session.signalIgnited;
    case 5:
      return true;
    default:
      return false;
  }
}

export function collectAllIntroGearGrants(config: IntroSequenceConfig): {
  gear: IntroGearGrant[];
  consumables: IntroConsumableGrant[];
} {
  return {
    gear: [
      config.stages.skillCheckGear.gear,
      config.stages.hudAndGear.gear,
      config.stages.suitAndCombatDrill.gear,
    ],
    consumables: config.stages.hudAndGear.bonusConsumables || [],
  };
}

/**
 * Pure gear & consumable grant reconciler:
 * Equips each intro relic into its target slot and adds bonus consumables without duplicating
 * items already claimed earlier in the intro (used both step-by-step and during Skip).
 */
export function applyIntroGearGrantsToAgent(
  agent: Agent,
  grants: { gear?: IntroGearGrant[]; consumables?: IntroConsumableGrant[] },
  itemRegistry: Record<string, ItemDefinition>,
  alreadyClaimedGearIds: string[] = [],
  consumablesAlreadyGranted = false
): Agent {
  const claimedSet = new Set(alreadyClaimedGearIds);
  const nextEquipment = { ...agent.equipment };
  const nextInventory = agent.inventory.map((entry) => ({ ...entry }));

  for (const relic of grants.gear || []) {
    if (!relic.itemId || claimedSet.has(relic.itemId)) continue;
    const def = itemRegistry[relic.itemId];
    if (!def) continue;

    const slot = def.equipSlot || relic.slot;
    const previousEquipped = nextEquipment[slot];
    nextEquipment[slot] = relic.itemId;

    // Preserve previous item cleanly in inventory if it wasn't already the same relic
    if (previousEquipped && previousEquipped !== relic.itemId) {
      const prevDef = itemRegistry[previousEquipped];
      const existing = nextInventory.find((i) => i.itemId === previousEquipped);
      if (existing && prevDef?.stackable) {
        existing.quantity += 1;
      } else if (!existing) {
        nextInventory.push({ itemId: previousEquipped, quantity: 1 });
      }
    }
  }

  if (!consumablesAlreadyGranted) {
    for (const bundle of grants.consumables || []) {
      if (!bundle.itemId || bundle.quantity <= 0) continue;
      const def = itemRegistry[bundle.itemId];
      if (!def) continue;
      const existing = nextInventory.find((i) => i.itemId === bundle.itemId);
      if (existing && def.stackable) {
        existing.quantity += bundle.quantity;
      } else if (!existing) {
        nextInventory.push({ itemId: bundle.itemId, quantity: bundle.quantity });
      }
    }
  }

  const updated: Agent = {
    ...agent,
    equipment: nextEquipment,
    inventory: nextInventory,
  };

  const recalculated = statService.recalculateDerivedStats(updated, itemRegistry);
  // Top off HP/MP/STA smoothly when equipping starter intro gear so new heroes don't start half-full after maxHp/maxMana rises
  return {
    ...recalculated,
    stats: {
      ...recalculated.stats,
      hp: recalculated.stats.maxHp,
      mana: recalculated.stats.maxMana,
      stamina: recalculated.stats.maxStamina,
    },
  };
}
