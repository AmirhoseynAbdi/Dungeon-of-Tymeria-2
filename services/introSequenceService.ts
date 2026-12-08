import { Agent, Attribute, CharacterStats, EquipmentSlot, ItemDefinition } from '../types';
import { PackAssetThemeId, GOTHAM_GENERATED_ASSETS } from './gothamAssetPack';
import { MARIO_GENERATED_ASSETS } from './marioAssetPack';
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
    editorSummary: 'Final briefing highlighting Quests, Factions, World Map, and Chronicle Log.',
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
        subtitle: '+1 AC · +1 INT · Forensic HUD & Voice Scrambler',
        claimButtonLabel: 'Claim & Equip Bat-Cowl',
        iconKey: 'cowl',
      },
    },
    hudAndGear: {
      eyebrow: 'Prologue 3 of 6 · Claim the Utility Belt',
      title: 'Arm the WayneTech Utility Belt',
      storyBeat:
        'As the Cowl seals over your brow, tactical readouts paint across your visor—Health (HP), Gadget Energy (MP), Stamina (STA), Armor Class (AC), and Credits. Below the console, a brass-plated Utility Belt slides forward packed with a Cryo-Batarang and a Smoke Pellet.',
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
        subtitle: '+1 DEX · +4 Max MP · +4 Max STA · Quick-Draw Rig',
        claimButtonLabel: 'Equip Utility Belt & Stock Gadgets',
        iconKey: 'belt',
      },
      bonusConsumables: [
        { itemId: 'gotham_cryo_batarang', quantity: 1, displayName: 'Cryo-Batarang ×1' },
        { itemId: 'gotham_smoke_pellet', quantity: 1, displayName: 'WayneTech Smoke Pellet ×1' },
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
        subtitle: '+2 AC · +5 Max HP · Ballistic Weave',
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
        'Major choices send lasting shockwaves through Gotham\'s 4 Factions, 6 Districts, and connected Quests. Watch how the city fractures the moment the Bat-Signal burns.',
      backdropUrl: GOTHAM_GENERATED_ASSETS.skylineBackdrop,
      guideName: "Alfred's Hologram",
      guideTitle: 'Cowl Comms Uplink · Live',
      guidePortrait: 'batman.png',
      spotlightTarget: 'game-menu',
      spotlightLabel: 'Top-Right Menu · World Map, Quests & Factions',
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
        'Track active and connected stories in Quests, inspect Faction standings, travel districts on the World Map, and review every roll in the Chronicle Log.',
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
          label: 'Connected Quests & Factions',
          detail: 'Save Harvey Dent, earn Oracle\'s trust, or rule through fear—every quest reshapes Gotham.',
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
        'Smoke curls over the northern pines as Warlord Grok\'s Iron Horde probes the Crossroads watchfires. At the lantern-lit stone waypost, a bloodied royal sentinel stumbles out of the mist clutching a wax-sealed war dispatch from High King Alaric.',
      tipText:
        'Encounter Cards drive every region in Tymeria. Swipe or click a directional choice to parley, inspect, aid, or draw steel.',
      backdropUrl: '/assets/images/lowres_bg_forest.png',
      guideName: 'Merchant Eldric',
      guideTitle: 'Crossroads Quartermaster',
      guidePortrait: 'npc_eldric.png',
      cardName: 'Wounded Citadel Sentinel',
      cardPortrait: 'npc_gorim.png',
      cardDialogue:
        'Hold—wayfarer! The Iron Horde shattered the northern bridge! Carry this Sun-Crown dispatch before the roads seal shut!',
      spotlightTarget: 'card-stage',
      spotlightLabel: 'Center Stage · Encounter Card & Directional Choices',
      choices: [
        {
          id: 'tymeria_read',
          direction: 'RIGHT',
          label: 'Break the Sun-Crown Seal',
          responseSpeaker: 'Merchant Eldric',
          responseTitle: 'Royal Mandate Verified',
          responseText:
            '"By the Sun Shrine—King Alaric calls for a road-champion at the Crossroads tonight. Step inside the watchpost armory before the raiders arrive."',
        },
        {
          id: 'tymeria_aid',
          direction: 'LEFT',
          label: 'Steady the Wounded Sentinel',
          responseSpeaker: 'Merchant Eldric',
          responseTitle: 'A Steadfast Ally',
          responseText:
            '"Well met, traveler. A steady hand is rarer than gold on these roads. Take the Citadel vanguard relics waiting in the footlocker."',
        },
        {
          id: 'tymeria_scout',
          direction: 'UP',
          label: 'Scan the Northern Timberline',
          responseSpeaker: 'Merchant Eldric',
          responseTitle: 'Raider Torches Spotted',
          responseText:
            '"Sharp eyes—those are Iron Horde outriders crossing the ridge. We have minutes to arm you and light the Crossroads Watchfire."',
        },
      ],
    },
    skillCheckGear: {
      eyebrow: 'Prologue 2 of 6 · D20 Skill Check',
      title: 'Unseal the Citadel Footlocker',
      storyBeat:
        'Eldric raises his brass lantern over a rune-clasped chest left by the Ironhold vanguard. Test your wit against the ancient Sun-Crown ward with a live D20 check to claim your first piece of frontier protection.',
      tipText:
        'D20 checks combine your base roll (1–20) with your attribute modifier against the target DC.',
      backdropUrl: '/assets/images/lowres_bg_dungeon.png',
      guideName: 'Merchant Eldric',
      guideTitle: 'Crossroads Quartermaster',
      guidePortrait: 'npc_eldric.png',
      spotlightTarget: 'stage',
      spotlightLabel: 'Live D20 Skill Check & Relic Unlock',
      checkTitle: 'Sun-Crown Rune-Latch Check',
      attribute: 'wis',
      dc: 10,
      successHeadline: 'Rune Clasp Opens Cleanly',
      successText:
        'The amber ward resonates and springs open without a scratch. Eldric nods approvingly: "Take the Ironhold helm—it has turned goblin shafts before."',
      overrideHeadline: 'Quartermaster Crowbar Override',
      overrideText:
        'The ward sparks stubbornly, so Eldric pops the rusted pin with an iron pry-bar. "No ceremony needed—strap it on before the raiders reach the gate."',
      gear: {
        itemId: 'iron_helmet',
        displayName: 'Wayfarer Iron Helm',
        slot: 'head',
        subtitle: '+1 AC · +1 WIS · Forged Ironhold Headgear',
        claimButtonLabel: 'Claim & Equip Helm',
        iconKey: 'cowl',
      },
    },
    hudAndGear: {
      eyebrow: 'Prologue 3 of 6 · Hero HUD & Apothecary Pack',
      title: 'Check Your Vitals & Frontier Relics',
      storyBeat:
        'Alchemist Elara steps from the lantern glow with a silver Sun-Ward charm and a freshly brewed draught. Review your live Hero HUD in the top-left corner as you equip the charm and watch your vitality rise.',
      tipText:
        'Your Hero HUD tracks HP, Mana (MP), Stamina (STA), Armor Class (AC), and Gold in real time.',
      backdropUrl: '/assets/images/lowres_bg_forest.png',
      guideName: 'Alchemist Elara',
      guideTitle: 'Crossroads Apothecary',
      guidePortrait: 'npc_elara.png',
      spotlightTarget: 'hero-hud',
      spotlightLabel: 'Top-Left Hero HUD · Live HP, MP, STA & AC',
      hudCallouts: [
        {
          label: 'HP & Armor Class',
          detail: 'Higher AC deflects steel; potions and Sun Shrines restore lost HP.',
        },
        {
          label: 'Mana & Stamina',
          detail: 'Spend MP for arcane spells and STA for disciplined martial techniques.',
        },
      ],
      gear: {
        itemId: 'amulet_health',
        displayName: "Warden's Vitality Charm",
        slot: 'amulet',
        subtitle: '+5 Max HP · +2 Max MP · Sun-Ward Talisman',
        claimButtonLabel: 'Equip Charm & Pack Draughts',
        iconKey: 'belt',
      },
      bonusConsumables: [
        { itemId: 'potion_heal_minor', quantity: 1, displayName: 'Minor Healing Potion ×1' },
        { itemId: 'potion_mana_minor', quantity: 1, displayName: 'Minor Mana Potion ×1' },
      ],
    },
    suitAndCombatDrill: {
      eyebrow: 'Prologue 4 of 6 · Vanguard Armor & Skirmish',
      title: 'Strap On the Frontier Brigandine',
      storyBeat:
        'An Iron Horde goblin outrider vaults the low stone wall with a jagged cleaver! Fasten your Sun-Crown Frontier Brigandine and test Tymeria\'s turn-based combat in a live clash.',
      tipText:
        'Combat alternates strictly 1 Action per Turn. Combine weapon strikes, arcane spells, and Guard stances.',
      backdropUrl: '/assets/images/lowres_bg_forest.png',
      guideName: 'Captain Gorim',
      guideTitle: 'Ironhold Vanguard Sentinel',
      guidePortrait: 'npc_gorim.png',
      spotlightTarget: 'card-stage',
      spotlightLabel: 'Live Tactical Drill · Combat Actions',
      gear: {
        itemId: 'frontier_brigandine',
        displayName: 'Sun-Crown Frontier Brigandine',
        slot: 'body',
        subtitle: '+2 AC · Riveted Vanguard Armor',
        claimButtonLabel: 'Equip Frontier Brigandine',
        iconKey: 'suit',
      },
      drillEnemyName: 'Iron Horde Goblin Scout',
      drillEnemyPortrait: 'goblin.png',
      drillEnemyMaxHp: 18,
      drillEnemyTelegraph: 'Lunging with a serrated cleaver — strike, cast, or brace!',
      drillVictoryText:
        'The goblin outrider flees into the dark pines, dropping his torch. Captain Gorim salutes: "Clean steel—the Crossroads stands!"',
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
          description: 'Deflect the incoming cleaver and counter cleanly.',
          baseDamage: 6,
          bonusDefense: 4,
        },
      ],
    },
    signalClimax: {
      eyebrow: 'Prologue 5 of 6 · Light the Watchfire',
      title: 'Ignite the Crossroads Beacon',
      storyBeat:
        'With the outrider routed, the great iron brazier atop the Crossroads milestone awaits your torch. Lighting it warns every citadel from Alerion to Ironhold—and tells Warlord Grok that a champion stands in his path.',
      tipText:
        'Your deeds shift faction standing across Tymeria and unlock connected high-stakes Quests.',
      backdropUrl: '/assets/images/lowres_bg_realm.png',
      guideName: 'High King Alaric',
      guideTitle: 'Sovereign of the Sun-Crown',
      guidePortrait: 'king_alaric.png',
      spotlightTarget: 'game-menu',
      spotlightLabel: 'Top-Right Menu · World Map, Quests & Factions',
      signalButtonLabel: 'LIGHT THE WATCHFIRE',
      signalIgnitedTitle: 'THE CROSSROADS BEACON BURNS',
      signalIgnitedSubtitle:
        'Golden fire erupts against the twilight clouds, rallying allied citadels and drawing Iron Horde banners toward the borderlands.',
      chronicleEntry:
        'A new champion lit the Crossroads Watchfire, rallying the Crown, Merchant Guild, and Arcane Conclave against Warlord Grok\'s Iron Horde.',
      reactions: [
        {
          id: 'tymeria_r1',
          factionName: 'Kingdom of Tymeria',
          district: 'Highhaven & Alerion',
          tone: 'ALLY',
          headline: 'Citadel Watchtowers Answer the Flame',
          detail: 'Royal patrols tighten their perimeter and dispatch silver-cloaked outriders to support the Crossroads.',
        },
        {
          id: 'tymeria_r2',
          factionName: 'Merchant Guild',
          district: 'Oakhaven Market',
          tone: 'MYSTERY',
          headline: 'Caravans Post Armed Escort Bounties',
          detail: 'Brokers like Silas and Eldric double gold payouts for iron, timber, and safe road passage.',
        },
        {
          id: 'tymeria_r3',
          factionName: 'Arcane Conclave',
          district: 'Starlight Spire · Eldoria',
          tone: 'ALLY',
          headline: 'Ley-Line Wards Hum Awake',
          detail: 'Elven star-weavers unseal ancient spell-scrolls and send apothecary reagents down the river road.',
        },
        {
          id: 'tymeria_r4',
          factionName: 'Iron Horde Raiders',
          district: 'Obsidian Gate',
          tone: 'CHAOS',
          headline: 'Warlord Grok Sounds the War-Horns',
          detail: 'Orc reavers and highway cutthroats surge across the northern passes to test the beacon\'s defender.',
        },
      ],
    },
    campaignLaunch: {
      eyebrow: 'Prologue 6 of 6 · Begin Your Chronicle',
      title: 'Step Into the Crossroads',
      storyBeat:
        'Your helm is buckled, your Sun-Crown brigandine is set, and the watchfire blazes across the northern valley. Trade with townsfolk, brew alchemy, rally the citadels, and confront Warlord Grok at the Obsidian Gate.',
      tipText:
        'Open the Chronicle Log, Quests & Factions, or World Map anytime from the HUD.',
      backdropUrl: '/assets/images/lowres_bg_realm.png',
      guideName: 'High King Alaric',
      guideTitle: 'Sovereign of the Sun-Crown',
      guidePortrait: 'king_alaric.png',
      spotlightTarget: 'chronicle-log',
      spotlightLabel: 'Bottom-Right Chronicle Log · Live Rolls & Realm History',
      launchButtonLabel: 'Begin Adventure',
      systemHighlights: [
        {
          label: 'Living Location Decks',
          detail: 'Every village, shrine, wood, and ruin holds distinct townsfolk, resources, and monsters.',
        },
        {
          label: 'Unified Quests & Factions',
          detail: 'Pursue short local contracts or sweeping connected questlines that reshape Tymeria.',
        },
        {
          label: 'Replay Anytime',
          detail: 'Revisit this prologue or the rules guide anytime from Menu → Replay Intro.',
        },
      ],
    },
  },
};

export const DEFAULT_MARIO_INTRO_CONFIG: IntroSequenceConfig = {
  enabled: true,
  themeTone: 'ARCANE_CHRONICLE',
  packTitle: 'Super Mario: Kingdom of the Seven Stars — Call of Toad Town',
  stages: {
    discoveryCard: {
      eyebrow: 'Prologue 1 of 6 · Toad Town Plaza',
      title: 'Shadows Over Peach’s Castle',
      storyBeat:
        'Airship propellers thunder across the blue sky above Toad Town! Bowser Jr.’s Clown Car just shattered the stained-glass Star Vault at Peach’s Castle, scattering Power Stars across the kingdom as Captain Toad skids into the plaza waving a golden dispatch.',
      tipText:
        'Encounter Cards drive every region in the Mushroom Kingdom. Swipe or click a directional choice to talk, inspect, or jump into action.',
      backdropUrl: MARIO_GENERATED_ASSETS.kingdomBackdrop,
      guideName: 'Captain Toad',
      guideTitle: 'Toad Brigade Quartermaster',
      guidePortrait: 'toad.png',
      cardName: 'Captain Toad',
      cardPortrait: 'toad.png',
      cardDialogue:
        'Hero! Bowser’s armada just cracked the Castle Star Seal! Grab Princess Peach’s Star Call before the Warp Pipes lock down!',
      spotlightTarget: 'card-stage',
      spotlightLabel: 'Center Stage · Encounter Card & Directional Choices',
      choices: [
        {
          id: 'mario_intro_read_letter',
          direction: 'RIGHT',
          label: 'Open Princess Peach’s Star Call',
          responseSpeaker: 'Captain Toad',
          responseTitle: 'Royal Star Alert',
          responseText:
            '"Peach says Bowser took the Grand Star to his Lava Fortress—and Kamek’s hexing Yoshi’s Island! Follow me to the Brigade supply ? Block!"',
        },
        {
          id: 'mario_intro_check_pipe',
          direction: 'LEFT',
          label: 'Inspect the Rattling Warp Pipe',
          responseSpeaker: 'Captain Toad',
          responseTitle: 'Koopa Scouts Inbound',
          responseText:
            '"Goombas and Shy Guys are already popping out of the eastern pipes! Let’s unlock your Hero Cap and Star Brooch before we head out."',
        },
        {
          id: 'mario_intro_rally_toads',
          direction: 'UP',
          label: 'Rally the Toad Town Watch',
          responseSpeaker: 'Captain Toad',
          responseTitle: 'Brigade Ready!',
          responseText:
            '"That’s the spirit! The Brigade will keep the plaza lights burning while you gear up at Professor E. Gadd’s field crate."',
        },
      ],
    },
    skillCheckGear: {
      eyebrow: 'Prologue 2 of 6 · D20 Skill Check',
      title: 'Pop Open the Locked Star ? Block',
      storyBeat:
        'Professor E. Gadd rolls out a star-sealed golden ? Block humming with celestial energy. Test your wits with a live D20 check to release the Starlight latch and claim your Hero Red Cap.',
      tipText:
        'D20 Skill Checks roll 1–20 plus your attribute modifier against the Difficulty Class (DC). Even a tough roll pushes the story forward.',
      backdropUrl: MARIO_GENERATED_ASSETS.kingdomBackdrop,
      guideName: 'Professor E. Gadd',
      guideTitle: 'Star-Tech Inventor',
      guidePortrait: 'egadd.png',
      spotlightTarget: 'stage',
      spotlightLabel: 'Live D20 Skill Check & Relic Unlock',
      checkTitle: 'Star-Lock ? Block Calibration',
      attribute: 'wis',
      dc: 10,
      successHeadline: 'Star-Lock Pops Open!',
      successText:
        'Ding-ding! Sparks of golden stardust burst from the block as the lid springs wide. "Splendid form! Put on that Hero Red Cap!"',
      overrideHeadline: 'E. Gadd Emergency Wrench!',
      overrideText:
        'The ? Block buzzes stubbornly until E. Gadd gives it a sharp whap with his Poltergust wrench. "Close enough—put on the Hero Cap!"',
      gear: {
        itemId: 'mario_hero_cap',
        displayName: 'Hero Red Cap',
        slot: 'head',
        subtitle: '+1 AC · +1 WIS · Star-Blessed Adventure Cap',
        claimButtonLabel: 'Claim & Equip Hero Cap',
        iconKey: 'cowl',
      },
    },
    hudAndGear: {
      eyebrow: 'Prologue 3 of 6 · Hero HUD & Power-Ups',
      title: 'Equip the Starlight Brooch',
      storyBeat:
        'Princess Peach’s courier hands you a gleaming Starlight Brooch along with emergency Mushrooms and Honey Syrup. Watch your top-left Hero HUD update live as you fasten the brooch.',
      tipText:
        'Your Hero HUD shows HP, Flower Magic (MP), Stamina (STA), Armor Class (AC), and Gold Coins at all times.',
      backdropUrl: MARIO_GENERATED_ASSETS.kingdomBackdrop,
      guideName: 'Princess Peach',
      guideTitle: 'Starlight Sovereign',
      guidePortrait: 'peach.png',
      spotlightTarget: 'hero-hud',
      spotlightLabel: 'Top-Left Hero HUD · Live HP, MP, STA & AC',
      hudCallouts: [
        {
          label: 'HP & Armor Class',
          detail: 'Super Mushrooms restore HP; higher AC shrugs off Koopa shells and hammers.',
        },
        {
          label: 'Magic & Stamina',
          detail: 'MP fuels Fire & Ice Flowers; STA powers acrobatic strikes and stomps.',
        },
      ],
      gear: {
        itemId: 'mario_star_brooch',
        displayName: 'Starlight Brooch',
        slot: 'amulet',
        subtitle: '+5 Max HP · +3 Max MP · Star Road Talisman',
        claimButtonLabel: 'Equip Starlight Brooch & Pack Shrooms',
        iconKey: 'belt',
      },
      bonusConsumables: [
        { itemId: 'potion_heal_minor', quantity: 1, displayName: 'Mini Red Mushroom ×1' },
        { itemId: 'potion_mana_minor', quantity: 1, displayName: 'Honey Syrup ×1' },
      ],
    },
    suitAndCombatDrill: {
      eyebrow: 'Prologue 4 of 6 · Star Overalls & Skirmish',
      title: 'Gear Up & Stomp the Goomba Scout',
      storyBeat:
        'A grumpy Goomba Scout leaps right out of the eastern Warp Pipe! Pull on your reinforced Star-Stitched Overalls and clear the plaza in a quick turn-based clash alongside Luigi.',
      tipText:
        'Combat runs strictly 1 Action per Turn. Mix jump-strikes, elemental Fire/Ice spells, and Guard blocks to outsmart tougher foes.',
      backdropUrl: MARIO_GENERATED_ASSETS.kingdomBackdrop,
      guideName: 'Luigi',
      guideTitle: 'Green Thunder Scout',
      guidePortrait: 'luigi.png',
      spotlightTarget: 'card-stage',
      spotlightLabel: 'Live Tactical Clash · Combat Actions',
      gear: {
        itemId: 'mario_star_overalls',
        displayName: 'Star-Stitched Overalls',
        slot: 'body',
        subtitle: '+2 AC · +4 Max HP · Reinforced Hero Denim',
        claimButtonLabel: 'Equip Star-Stitched Overalls',
        iconKey: 'suit',
      },
      drillEnemyName: 'Koopa Vanguard Goomba',
      drillEnemyPortrait: 'goomba.png',
      drillEnemyMaxHp: 16,
      drillEnemyTelegraph: 'Lowering its cap for a headbonk charge — strike, blast, or guard!',
      drillVictoryText:
        'POOF! The Goomba tumbles back into the Warp Pipe in a burst of stars. Luigi cheers: "Okey-dokey! Toad Town is safe!"',
      moves: [
        {
          id: 'mario_drill_stomp',
          kind: 'strike',
          label: 'Super Jump Stomp',
          resourceLabel: '3 STA · Physical',
          description: 'Vault high and land a crisp heroic stomp scaled by STR/DEX.',
          baseDamage: 10,
          bonusDefense: 0,
        },
        {
          id: 'mario_drill_fire',
          kind: 'gadget',
          label: 'Fire Flower Toss',
          resourceLabel: '4 MP · Fire Magic',
          description: 'Hurl a bouncing fireball scaled by INT to scorch Koopa foes.',
          baseDamage: 11,
          bonusDefense: 1,
        },
        {
          id: 'mario_drill_guard',
          kind: 'guard',
          label: 'Shell Deflect Guard',
          resourceLabel: '0 Cost · +4 Guard',
          description: 'Brace behind your guard to blunt the attack and counter cleanly.',
          baseDamage: 6,
          bonusDefense: 4,
        },
      ],
    },
    signalClimax: {
      eyebrow: 'Prologue 5 of 6 · Ring the Star Bell',
      title: 'Ring the Toad Town Star Bell',
      storyBeat:
        'With the plaza cleared, the golden Star Bell above Toad Town awaits your strike. Ringing it alerts Princess Peach, Yoshi’s Island, and E. Gadd’s Observatory—and echoes all the way to Bowser’s Lava Fortress!',
      tipText:
        'Every quest and choice shifts standing across the 4 Mushroom Kingdom Factions and unlocks connected adventures.',
      backdropUrl: MARIO_GENERATED_ASSETS.lavaFortressBg,
      guideName: 'Princess Peach',
      guideTitle: 'Starlight Sovereign',
      guidePortrait: 'peach.png',
      spotlightTarget: 'game-menu',
      spotlightLabel: 'Top-Right Menu · World Map, Quests & Factions',
      signalButtonLabel: 'RING THE STAR BELL',
      signalIgnitedTitle: 'THE STAR CALL ECHOES ACROSS THE KINGDOM',
      signalIgnitedSubtitle:
        'Golden star-chimes ripple over Peach’s Castle, Yoshi’s waterfalls, and the Comet Observatory while Bowser’s airships roar on the horizon.',
      chronicleEntry:
        'The hero rang the Toad Town Star Bell, rallying the Mushroom Royal Court, Toad Brigade, and Star Observatory to reclaim the stolen Power Stars from King Bowser.',
      reactions: [
        {
          id: 'mario_r1',
          factionName: 'Mushroom Royal Court',
          district: "Peach's Royal Castle",
          tone: 'ALLY',
          headline: 'Princess Peach Unlocks the Castle Courtyard',
          detail: '"The Star Bell! Meet me at the shattered Castle Vault—Bowser Jr. left a glowing trail!"',
        },
        {
          id: 'mario_r2',
          factionName: 'Comet Star Observatory',
          district: 'E. Gadd Lab',
          tone: 'MYSTERY',
          headline: 'Professor E. Gadd Fires Up the Star Radar',
          detail: '"Jibber-jabber! Power Star signals pinged in three regions—swing by the Observatory!"',
        },
        {
          id: 'mario_r3',
          factionName: 'Toad Brigade & Yoshi Clan',
          district: "Yoshi's Tropical Island",
          tone: 'ALLY',
          headline: 'Yoshi & Captain Toad Rally the Warp Pipes',
          detail: 'Brigade scouts open the Warp Pipe roads while Yoshi defends the island nests from Kamek.',
        },
        {
          id: 'mario_r4',
          factionName: "Bowser's Koopa Armada",
          district: "Bowser's Lava Fortress",
          tone: 'CHAOS',
          headline: 'King Bowser Seals the Lava Bridge',
          detail: '"BWAHAHAHA! Bring all the mushrooms you want—the Grand Star stays right here in my keep!"',
        },
      ],
    },
    campaignLaunch: {
      eyebrow: 'Prologue 6 of 6 · Here We Go!',
      title: 'Step Into Toad Town Plaza',
      storyBeat:
        'Your Hero Cap is set, your Starlight Brooch is gleaming, and every Warp Pipe across the Mushroom Kingdom awaits. Track down the stolen Power Stars, rescue Yoshi’s Island and Boo Woods, and storm Bowser’s Lava Fortress!',
      tipText:
        'Check Quests & Factions, travel the Mushroom Kingdom Overworld, and review rolls in the Chronicle Log anytime.',
      backdropUrl: MARIO_GENERATED_ASSETS.kingdomBackdrop,
      guideName: 'Captain Toad',
      guideTitle: 'Toad Brigade Quartermaster',
      guidePortrait: 'toad.png',
      spotlightTarget: 'chronicle-log',
      spotlightLabel: 'Bottom-Right Chronicle Log · Live Rolls & Kingdom History',
      launchButtonLabel: 'Here We Go!',
      systemHighlights: [
        {
          label: 'Six Mushroom Worlds',
          detail: 'Travel from Toad Town and Peach’s Castle to Yoshi’s Island, Boo Mansion, and Bowser’s Fortress.',
        },
        {
          label: 'Connected Quests & Factions',
          detail: 'Tackle quick Toad Town jobs or multi-quest Power Star sagas with lasting kingdom impact.',
        },
        {
          label: 'Replay Anytime',
          detail: 'Revisit this prologue anytime from Menu → Replay Intro.',
        },
      ],
    },
  },
};

export function getDefaultIntroConfigForTheme(theme: PackAssetThemeId): IntroSequenceConfig {
  if (theme === 'gotham') {
    return clone(DEFAULT_GOTHAM_INTRO_CONFIG);
  }
  if (theme === 'mario') {
    return clone(DEFAULT_MARIO_INTRO_CONFIG);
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
