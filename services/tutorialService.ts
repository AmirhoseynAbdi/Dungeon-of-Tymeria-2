import { STAT_ROLE_SUMMARIES } from './statRules';
import { RECIPES } from '../static/recipeData';
import { ITEM_DEFINITIONS } from '../static/itemData';
import { Attribute } from '../types';

export type SpotlightTargetId =
  | 'stage'
  | 'card-stage'
  | 'hero-hud'
  | 'game-menu'
  | 'chronicle-log';

export interface PracticeCardOption {
  id: string;
  direction: 'LEFT' | 'RIGHT' | 'UP' | 'DOWN';
  keyHint: string;
  label: string;
  outcomeTitle: string;
  outcomeDetail: string;
}

export interface IntroSlide {
  id: string;
  stepNumber: number;
  eyebrow: string;
  title: string;
  narrative: string;
  spotlightTarget: SpotlightTargetId;
  spotlightLabel: string;
  cardPlacement: 'center' | 'bottom-right' | 'bottom-left' | 'top-center';
  highlights: { label: string; detail: string }[];
  backdropTheme: 'forest' | 'town' | 'dungeon' | 'castle';
  visualKey: 'realm' | 'deck' | 'combat' | 'world' | 'quest';
  practiceOptions?: PracticeCardOption[];
  interactiveStatsPreview?: boolean;
}

export interface TutorialRuleItem {
  title: string;
  summary: string;
  detail?: string;
}

export interface TutorialBlock {
  heading: string;
  description?: string;
  items: TutorialRuleItem[];
}

export interface TutorialTab {
  id: 'overview' | 'combat' | 'stats' | 'world' | 'quests';
  label: string;
  shortLabel: string;
  headline: string;
  lead: string;
  blocks: TutorialBlock[];
}

export interface StatGuideEntry {
  key: Attribute;
  shortLabel: string;
  name: string;
  primaryRole: string;
  effectsSummary: string;
  mechanicsDetail: string;
  formulaNote: string;
}

export interface AlchemyRecipeGuideEntry {
  resultId: string;
  resultName: string;
  resultDescription: string;
  ingredientNames: string[];
}

export const PRACTICE_CARD_OPTIONS: PracticeCardOption[] = [
  {
    id: 'practice_left',
    direction: 'LEFT',
    keyHint: 'Swipe Left / A / ←',
    label: 'Greet the Wayfarer',
    outcomeTitle: 'Friendly Parley',
    outcomeDetail:
      'Left choices often initiate dialogue, parley, or cautious observation without drawing steel.',
  },
  {
    id: 'practice_right',
    direction: 'RIGHT',
    keyHint: 'Swipe Right / D / →',
    label: 'Draw Steel & Engage',
    outcomeTitle: 'Battle or Direct Action',
    outcomeDetail:
      'Right choices typically engage hostile foes in 1-Action/Turn combat, open Trade, or harvest a Resource Station.',
  },
  {
    id: 'practice_up',
    direction: 'UP',
    keyHint: 'Swipe Up / W / ↑',
    label: 'Inspect Surroundings',
    outcomeTitle: 'Special Action or Shrine Blessing',
    outcomeDetail:
      'Up choices trigger secondary interactions such as praying at shrines, opening Alchemy, or attempting a skill check.',
  },
  {
    id: 'practice_down',
    direction: 'DOWN',
    keyHint: 'Swipe Down / S / ↓',
    label: 'Step Past Quietly',
    outcomeTitle: 'Evade or Decline',
    outcomeDetail:
      'Down choices let you back away, decline a quest for now, or move on to the next card in the location deck.',
  },
];

export const INTRO_SLIDES: IntroSlide[] = [
  {
    id: 'prologue',
    stepNumber: 1,
    eyebrow: 'Step 1 of 5 · Prologue at The Crossroads',
    title: 'War Drums Stir Beyond the Obsidian Gate',
    narrative:
      'Iron Horde raiders press outward from the northern passes toward Oakhaven, Millbrook, and Highhaven Crown City. As Valerius the Spellblade, you arrive at The Crossroads armed with steel, four arcane spells, three combat techniques, and herbal supplies.',
    spotlightTarget: 'stage',
    spotlightLabel: 'Live Realm Stage · The Crossroads',
    cardPlacement: 'center',
    highlights: [
      {
        label: 'Hero Loadout',
        detail: 'Valerius · Lv.1 Spellblade · 120 Gold · Sword, Shield & Leather Armor',
      },
      {
        label: 'Starting Location',
        detail: 'The Crossroads — home to Merchant Eldric, Alchemist Elara, Sun Shrine & roaming bandits',
      },
      {
        label: '3 Save Profiles',
        detail: 'Each profile keeps an independent world state, quest log, and character build',
      },
    ],
    backdropTheme: 'forest',
    visualKey: 'realm',
  },
  {
    id: 'deck_practice',
    stepNumber: 2,
    eyebrow: 'Step 2 of 5 · Hands-On Card & Outcome Spotlight',
    title: 'Choose Actions & Review On-Screen Outcomes',
    narrative:
      'Every location is a deck of encounter cards. On the highlighted card stage, you can swipe or click up to 4 directional choices (annotated with roll ranges like [1-20] or [1-3]). After each action, an on-screen Outcome & Gains Card shows exactly what happened and what you gained before you advance to the next encounter:',
    spotlightTarget: 'card-stage',
    spotlightLabel: 'Center Stage · Active Encounter Card, Roll Ranges & Outcome Summary',
    cardPlacement: 'bottom-right',
    highlights: [
      {
        label: 'On-Screen Outcome & Gains',
        detail: 'Every action displays what happened plus +Items, +Gold, +XP, +HP, +MP & +STA gained—click Next Encounter when ready',
      },
      {
        label: '3 Control Modes & Hunter D-Pad',
        detail: 'Use Swipe gestures, Buttons, or Hunter Mode (WASD/Arrows + on-screen D-Pad) and Rest/Camp on cleared locations',
      },
    ],
    backdropTheme: 'town',
    visualKey: 'deck',
    practiceOptions: PRACTICE_CARD_OPTIONS,
  },
  {
    id: 'hero_stats_spotlight',
    stepNumber: 3,
    eyebrow: 'Step 3 of 5 · Hero HUD, 3D D20 Rolls & Attributes',
    title: 'Vitals, 3D D20 Roll Ranges & 6 Core Attributes',
    narrative:
      'Your Hero Card in the top-left tracks Health (HP), Mana (MP), Stamina (STA), Armor Class (AC), and Gold. Every action that needs a roll tumbles a 3D D20 (Normal or Quick speed in Settings) displaying exact roll numbers (1-20, 1-6, 1-10, 1-15) and exact Crit ×2, Weakness ×2, Resistance ÷2 & Fortitude math:',
    spotlightTarget: 'hero-hud',
    spotlightLabel: 'Top-Left HUD · Hero Vitals, Quick Equip & Level-Up Banner',
    cardPlacement: 'bottom-right',
    highlights: [
      {
        label: '3D D20 Roll Ranges & Quick Dice',
        detail: 'Shows exact base roll + modifiers + Crit/Weakness multipliers; toggle Normal/Quick roll speed in Settings',
      },
      {
        label: 'Inventory Inspector & Quick Equip',
        detail: 'Inspect any item stats before equipping/using, filter by Materials & Quest, or click Quick Equip Best Gear',
      },
    ],
    backdropTheme: 'dungeon',
    visualKey: 'combat',
    interactiveStatsPreview: true,
  },
  {
    id: 'menu_world_spotlight',
    stepNumber: 4,
    eyebrow: 'Step 4 of 5 · Menu, World Map & Crafting Spotlight',
    title: 'Navigate Roads, Harvest Stations & Brew Elixirs',
    narrative:
      'The top-right Menu opens your Inventory, World Map, Quests, Hero Sheet, Spells, and Tutorials. Travel along winding map roads between connected nodes (1 Turn per trip), trade & haggle with merchants, roll gathering yields at Resource Stations, and brew potions.',
    spotlightTarget: 'game-menu',
    spotlightLabel: 'Top-Right HUD · Navigation Menu & World Systems',
    cardPlacement: 'bottom-left',
    highlights: [
      {
        label: 'Resource Station Rolls',
        detail: 'Mines, Woods, Farms & Weirs roll D20 ranges (e.g. 1-3, 1-4, 1-10, 1-15) boosted by your STR modifier',
      },
      {
        label: 'Chance NPC Loot',
        detail: 'Merchants and townsfolk carry chance-generated crafting materials & reagents',
      },
      {
        label: 'Alchemy & Haggling',
        detail: `Brew ${RECIPES.length} recipes with Alchemists · Roll CHA D20 (1-20 vs DC 15) to haggle merchant prices`,
      },
    ],
    backdropTheme: 'castle',
    visualKey: 'world',
  },
  {
    id: 'log_quests_spotlight',
    stepNumber: 5,
    eyebrow: 'Step 5 of 5 · Chronicle Log, Quests & Editor',
    title: 'D20 Quest Theater & Complete Field Manual',
    narrative:
      'Quest Starter cards appear in location decks when you meet their requirements. Accepting a quest opens Quest Theater with multi-step 3D D20 skill checks and boss battles, while the bottom-right Chronicle Log records every roll and outcome.',
    spotlightTarget: 'chronicle-log',
    spotlightLabel: 'Bottom-Right HUD · Chronicle Log & Quest Tracking',
    cardPlacement: 'top-center',
    highlights: [
      {
        label: 'Quest Theater D20 Checks',
        detail: 'Roll attribute-modified 3D D20 checks (1-20 vs DC) for gold, XP, and rare gear',
      },
      {
        label: 'Editor & Mods Studio',
        detail: 'Create custom NPCs, Resource Stations, Quests, Items, Spells & Map Nodes from Title',
      },
      {
        label: 'Tutorials Tab',
        detail: 'Open Menu → tutorials anytime to search rules, dice ranges, stat formulas, and all 16 alchemy recipes',
      },
    ],
    backdropTheme: 'forest',
    visualKey: 'quest',
  },
];

const EXTRA_STAT_DETAILS: Record<Attribute, { detail: string; formula: string }> = {
  str: {
    detail:
      'Drives standard melee weapon hit & damage rolls, increases Max Stamina, and boosts bonus material yields from STR-scaled Resource NPCs such as Mines and Woodcutting Camps.',
    formula: '+1 Melee Hit/Dmg per +1 mod · +1 Max STA per 2 STR · +1 Gather Yield per +2 mod (14, 18, 22...)',
  },
  dex: {
    detail:
      'Raises Armor Class (AC), drives finesse/dagger/bow weapon attacks when higher than STR, and widens your Critical Hit roll window.',
    formula: '+1 AC & Finesse Hit/Dmg per +1 mod · Crit window: 20 (5%) base → 19–20 (10%) at 14 DEX → 18–20 (15%) at 18 DEX',
  },
  con: {
    detail:
      'Increases Max HP directly and raises Fortitude, which subtracts flat damage from incoming physical and elemental hits.',
    formula: '+2 Max HP per +1 CON · Fortitude reduces incoming hit damage by floor((CON - 10) / 3)',
  },
  int: {
    detail:
      'Expands your Max Mana pool, increases Spell Hit accuracy, and empowers offensive spell damage and saving throw DCs.',
    formula: '+3 Max Mana per +1 INT · +1 Spell Hit & Spell Damage per +1 mod',
  },
  wis: {
    detail:
      'Boosts restorative spell healing, accelerates per-turn Mana & Stamina recovery, and improves Alchemy brewing mastery.',
    formula: '+2 Healing per +1 positive mod · MP Regen floor(WIS / 5)/turn · +5% Alchemy discovery per point',
  },
  cha: {
    detail:
      'Grants Debuff Resistance against enemy poison/burn/stun effects, improves Merchant buying & selling prices, and aids D20 Haggle checks.',
    formula: '+5% Debuff Resist per +1 mod (up to 35%) · ±2% Trade Favor per mod · Aids DC 15 Haggle roll',
  },
};

export const STAT_GUIDE_ENTRIES: StatGuideEntry[] = STAT_ROLE_SUMMARIES.map((role) => ({
  ...role,
  mechanicsDetail: EXTRA_STAT_DETAILS[role.key].detail,
  formulaNote: EXTRA_STAT_DETAILS[role.key].formula,
}));

export const ALCHEMY_RECIPE_GUIDE: AlchemyRecipeGuideEntry[] = RECIPES.map((recipe) => {
  const resultDef = ITEM_DEFINITIONS[recipe.result];
  return {
    resultId: recipe.result,
    resultName: resultDef?.name || recipe.result,
    resultDescription: resultDef?.description || 'Crafted alchemical item.',
    ingredientNames: recipe.ingredients.map((id) => ITEM_DEFINITIONS[id]?.name || id),
  };
});

export const TUTORIAL_TABS: TutorialTab[] = [
  {
    id: 'overview',
    label: 'Exploration & Controls',
    shortLabel: 'Controls',
    headline: 'How the Encounter Deck & Realm Loop Work',
    lead: 'Every location acts as a living card deck populated by townsfolk, merchants, shrines, resource stations, wandering beasts, and quest starters.',
    blocks: [
      {
        heading: 'Card Actions & Controls',
        items: [
          {
            title: 'Swipe Mode (Default)',
            summary:
              'Drag encounter cards Left, Right, Up, or Down—or click any directional option button around the card.',
            detail:
              'Up to 4 contextual options can appear on a single card (e.g., Attack, Greet, Trade, Gather, Pray, or Leave).',
          },
          {
            title: 'Buttons & Hunter Mode (WASD / Arrows / D-Pad)',
            summary:
              'Switch anytime in Menu → settings between Swipe gestures, Clickable Buttons, or Hunter mode (WASD/Arrow keys plus an on-screen directional D-Pad).',
          },
          {
            title: '3D D20 Dice Rolls, Crit Math & Quick Speed',
            summary:
              'Every action that requires a roll tumbles a 3D D20 displaying its exact roll range (1-20, 1-3 to 1-15, 1-6 to 2-12, 1-100) plus separate Crit (×2), Weakness (×2), Resistance (÷2), and Fortitude damage steps.',
            detail:
              'Switch Dice Roll Speed between Normal (1.05s) and Quick (0.45s) in Sound & Game Settings, and click Continue at your own pace.',
          },
          {
            title: 'On-Screen Outcome & Gains Card (Next Encounter)',
            summary:
              'After taking an action on an encounter card, an on-screen summary card writes out what happened and displays every item, Gold, XP, HP, Mana, Stamina, or stat change you gained.',
            detail:
              'Take your time reading the outcome and click "Next Encounter" (or press Space / Enter) whenever you are ready to transition to the next encounter in the deck.',
          },
          {
            title: 'Skip Card, Rest / Make Camp & Next Turn',
            summary:
              'Use "skip" in the Menu to cycle past a card without passing time. When a location deck is cleared, click "Rest / Make Camp" to recover HP, Mana & full Stamina while advancing 1 turn, or click "Next Turn".',
            detail:
              'Passing a turn ticks active buffs & debuffs, refreshes resource station cooldowns, and respawns cleared local encounters.',
          },
        ],
      },
      {
        heading: 'HUD, Chronicle Log & Save Profiles',
        items: [
          {
            title: 'Hero Portrait & Vitals (Top-Left)',
            summary:
              'Displays Level, Health (HP), Mana (MP), Stamina (STA), Armor Class (AC), Gold, and active status effect count.',
            detail:
              'Click the portrait card anytime to inspect your 7-slot Paper Doll Equipment, Attributes, Affinities, Spells, and Combat Skills.',
          },
          {
            title: 'Chronicle Log (Bottom-Right)',
            summary:
              'Records every D20 check, gather roll, level up, trade balance, and combat hit with turn numbers.',
          },
          {
            title: '3 Independent Save Profiles',
            summary:
              'Choose Profile 1, Profile 2, or Profile 3 from the Title Screen to maintain separate worlds, quests, and hero progressions.',
            detail:
              'Progress auto-saves after turns, combat, travel, trades, gathering, quest choices, and stat upgrades.',
          },
        ],
      },
    ],
  },
  {
    id: 'combat',
    label: 'Combat, Magic & Survival',
    shortLabel: 'Combat',
    headline: 'Turn-by-Turn Tactics, Spells, Skills & Revival',
    lead: 'Engaging a hostile bandit, beast, warlord, or quest ambush opens the turn-based Battle Stage.',
    blocks: [
      {
        heading: 'Strict Turn Economy (1 Action / Turn)',
        items: [
          {
            title: '1 Action Per Turn Per Side',
            summary:
              'Allies and enemies alternate taking strictly 1 Action per Turn. No attribute grants extra actions.',
            detail:
              'Use your action to strike with a weapon, trigger a Stamina skill, cast a Mana spell, use an inventory item, or attempt to flee.',
          },
          {
            title: 'Weapon Strike',
            summary:
              'Attack using your equipped Main Hand weapon. Heavy melee weapons scale with STR; light, ranged, and finesse weapons use DEX when higher.',
          },
          {
            title: 'Combat Skills (Stamina)',
            summary:
              'Techniques like Quick Slash, Shield Bash, or Second Wind consume Stamina (STA) for burst damage, stuns, or self-healing.',
          },
          {
            title: 'Arcane Spells (Mana)',
            summary:
              'Spells like Fire Bolt, Ray of Frost, Magic Missile, or Minor Heal spend Mana (MP). INT boosts spell hit & damage; WIS boosts healing.',
          },
        ],
      },
      {
        heading: 'Items, Conditions & Defeat',
        items: [
          {
            title: 'Potions & Throwables',
            summary:
              'Open your Bag in combat to drink Healing/Mana/Stoneskin/Speed/Invisibility potions or hurl Alchemist Fire, Acid Vials, Holy Water, Thunderstones, or Void Flasks.',
          },
          {
            title: 'Status Effects & Elemental Affinities',
            summary:
              'Debuffs (Poison, Burn, Stun, Bleed) and Buffs (Stoneskin, Haste, Invisibility, Shield) appear beside portraits with turn counters.',
            detail:
              'Inspect enemy Resistances (half damage) and Weaknesses (bonus damage) in combat before picking your spell element.',
          },
          {
            title: 'Out-of-Combat Spell Book & Revival at 0 HP',
            summary:
              'Cast healing or buff spells between fights via Menu → magic. If defeated at 0 HP, revive at full HP for 10 Gold or start fresh.',
          },
        ],
      },
    ],
  },
  {
    id: 'stats',
    label: 'Attributes & Leveling',
    shortLabel: 'Stats',
    headline: 'How Each Stat Shapes Your Hero & How Leveling Works',
    lead: 'Earning XP from defeated monsters and completed quests levels up your hero and awards +2 Stat Points per level to allocate as you choose.',
    blocks: [
      {
        heading: 'All 6 Core Attributes',
        items: STAT_GUIDE_ENTRIES.map((stat) => ({
          title: `${stat.shortLabel} (${stat.name}) · ${stat.primaryRole}`,
          summary: stat.effectsSummary,
          detail: `${stat.mechanicsDetail} [${stat.formulaNote}]`,
        })),
      },
      {
        heading: 'Upgrading & Equipment',
        items: [
          {
            title: 'XP & Level Thresholds',
            summary:
              'XP needed for the next level scales cleanly: 150 XP at Lv.1, then +100 XP per subsequent level (250, 350, 450...).',
          },
          {
            title: 'Spending Stat Points (+2 Per Level)',
            summary:
              'Leveling up refills HP/MP/STA and opens the Level Up modal—or click the golden "Level Up" button on the HUD or inside "hero & stats" anytime.',
            detail:
              'Every attribute shows exact "+1" previews (HP, Mana, Stamina, Crit %, Fortitude, or Gather Yield) before you spend a point.',
          },
          {
            title: 'Inventory Inspector & Quick Equip Best Gear',
            summary:
              'Filter your Inventory by All, Equipment, Consumables, or Materials & Quest, and select any item to inspect its stats and effects before equipping or using it.',
            detail:
              'Open Hero & Stats anytime and click "Quick Equip Best Gear" to automatically equip your strongest gear across all 7 slots.',
          },
        ],
      },
    ],
  },
  {
    id: 'world',
    label: 'World, Trade & Gathering',
    shortLabel: 'World & Craft',
    headline: 'Travel, Dynamic Markets, Resource Stations & Alchemy',
    lead: 'Venture beyond The Crossroads along winding roads to harvest raw reagents, trade for profit, and brew master potions.',
    blocks: [
      {
        heading: 'World Map & Regional Travel',
        items: [
          {
            title: 'Winding Roads & Connected Nodes',
            summary:
              'Open Menu → map to view Cities, Villages, Landmarks, Woods, Swamps, and Dungeons connected by curved roads.',
            detail:
              'Your current node is highlighted with a subtle golden glow. Click any directly connected neighbor node to travel there in 1 Turn.',
          },
          {
            title: 'Regional Supply, Demand & Stability',
            summary:
              'Settlements produce specific item types (cheaper to buy) and demand scarce goods (higher sell price), further modified by local Stability.',
          },
        ],
      },
      {
        heading: 'Resource Stations, Chance Loot & Trading',
        items: [
          {
            title: 'Resource NPCs (Mines, Woods, Farms, Weirs)',
            summary:
              'Resource stations appear as encounter cards in landmarks and wilds with a dedicated Gather option.',
            detail:
              'Each harvest rolls a random quantity between the station Min and Max plus your scaling stat bonus (STR by default: +1 per +2 mod), then enters a turn cooldown.',
          },
          {
            title: 'NPC Chance-Based Materials',
            summary:
              'Traders, alchemists, and townsfolk carry randomized crafting materials and reagents generated via chance drop tables.',
          },
          {
            title: 'Trading & D20 Haggling (DC 15)',
            summary:
              'Barter items and gold with merchants. CHA passively improves buy/sell rates (±2% per mod), or click Haggle to roll a D20 + CHA check against DC 15 for an extra 10% discount & bonus.',
          },
        ],
      },
      {
        heading: 'Alchemy Laboratory',
        items: [
          {
            title: `${RECIPES.length} Craftable Potions & Throwables`,
            summary:
              'Visit an Alchemist (such as Alchemist Elara at The Crossroads) to open the 3×3 Laboratory Grid and Recipe Compendium.',
            detail:
              'Use "Fill" on any recipe you have ingredients for, or experiment in the 3×3 grid. Wisdom increases alchemy mastery.',
          },
        ],
      },
    ],
  },
  {
    id: 'quests',
    label: 'Quests, Settings & Editor',
    shortLabel: 'Quests & Mods',
    headline: 'Branching Quests, Settings Customization & World Builder',
    lead: 'Shape your run with multi-stage quests, personalized interface preferences, and a built-in Editor for creating custom worlds.',
    blocks: [
      {
        heading: 'Quests & D20 Theater',
        items: [
          {
            title: 'Quest Starter Cards',
            summary:
              'Eligible quests appear inside local encounter decks when you match their location, level, or prerequisite conditions.',
            detail:
              'Accept to enter Quest Theater immediately, or decline for the turn without permanently losing the quest.',
          },
          {
            title: 'D20 Skill Checks & Inline Combat',
            summary:
              'Quest steps feature narrative choices, attribute-modified D20 checks (STR, DEX, CON, INT, WIS, CHA vs. DC), and scripted boss fights.',
          },
          {
            title: 'Quest Journal',
            summary:
              'Open Menu → quests anytime to inspect active objectives, resume paused quests in Theater, or review completed chronicles.',
          },
        ],
      },
      {
        heading: 'Settings & World Editor Studio',
        items: [
          {
            title: 'Sound Channels, Ambient Cadence & Combat Ducking',
            summary:
              'Adjust Master, SFX & Dice, and Ambient Soundscape volume sliders independently, mute individual channels, test live audio cues, pick Sparse/Natural/Lively ambient cadence, and toggle Combat Ducking.',
            detail:
              'Access Sound & Settings from either the Title Screen or the in-game Menu. Press Escape anytime to close open modals.',
          },
          {
            title: 'Gameplay Pacing, Quick Dice & Control Modes',
            summary:
              'Choose Manual or Auto Narrative travel pacing, Normal or Quick 3D D20 roll speed, Haptics, Font Size (Normal / Large / Huge), and Swipe / Buttons / Hunter D-Pad controls.',
          },
          {
            title: 'Editor & Mods Studio',
            summary:
              'Open Editor & Mods from the Title Screen to create or customize Heroes, NPCs, Resource Stations (yield pool, min–max range, cooldown, scaling stat), Bestiary monsters, Items, Spells, Skills, Events, Quests, and World Map nodes.',
            detail:
              'All custom creations and edits apply across active and new save profiles.',
          },
        ],
      },
    ],
  },
];

export function getTutorialTabById(id: TutorialTab['id']): TutorialTab {
  return TUTORIAL_TABS.find((t) => t.id === id) || TUTORIAL_TABS[0];
}

export interface TutorialSearchResult {
  tabId: TutorialTab['id'];
  tabLabel: string;
  blockHeading: string;
  item: TutorialRuleItem;
}

export function searchTutorialContent(query: string): TutorialSearchResult[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return [];

  const results: TutorialSearchResult[] = [];
  for (const tab of TUTORIAL_TABS) {
    for (const block of tab.blocks) {
      for (const item of block.items) {
        const haystack = `${tab.label} ${block.heading} ${item.title} ${item.summary} ${item.detail || ''}`.toLowerCase();
        if (haystack.includes(normalized)) {
          results.push({
            tabId: tab.id,
            tabLabel: tab.shortLabel,
            blockHeading: block.heading,
            item,
          });
        }
      }
    }
  }
  return results;
}
