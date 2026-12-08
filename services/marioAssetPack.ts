import { EnvironmentTheme, EnvironmentThemeId } from '../types';
import { BackgroundTemplate, BiomeType } from '../static/backgroundData';
import { isLegacyTymeriaAssetPath } from './gothamAssetPack';

const svgDataUri = (svgContent: string): string =>
  `data:image/svg+xml;utf8,${encodeURIComponent(svgContent.trim())}`;

// Bespoke 16-bit SNES/GBA Super Mario / Mushroom Kingdom assets stored under /public/assets/mario/
// All 12 character & enemy sprites are transparent, background-free PNG32 cutouts for crisp NPC+background staging.
export const MARIO_GENERATED_ASSETS = {
  // Primary hero & legacy property aliases (all pointing to transparent PNG cutouts)
  heroPlumber: '/assets/mario/npc_mario.png',
  allyPrincess: '/assets/mario/npc_peach.png',
  allyYoshi: '/assets/mario/npc_yoshi.png',
  villainKoopa: '/assets/mario/npc_bowser.png',

  // Full 12-character transparent Mushroom Kingdom cast
  mario: '/assets/mario/npc_mario.png',
  luigi: '/assets/mario/npc_luigi.png',
  peach: '/assets/mario/npc_peach.png',
  toad: '/assets/mario/npc_toad.png',
  yoshi: '/assets/mario/npc_yoshi.png',
  egadd: '/assets/mario/npc_egadd.png',
  bowser: '/assets/mario/npc_bowser.png',
  bowserJr: '/assets/mario/npc_bowser_jr.png',
  kamek: '/assets/mario/npc_kamek.png',
  kingBoo: '/assets/mario/npc_king_boo.png',
  goomba: '/assets/mario/npc_goomba.png',
  shyguy: '/assets/mario/npc_shyguy.png',

  // Full-bleed environment backdrops & overworld map
  kingdomBackdrop: '/assets/mario/kingdom_backdrop.jpg',
  lavaFortressBg: '/assets/mario/lava_fortress_bg.jpg',
  worldMap: '/assets/mario/world_map.jpg',
} as const;

export const MARIO_PRESET_PORTRAITS: Array<{ label: string; value: string }> = [
  { label: 'Super Mario (Hero)', value: 'mario.png' },
  { label: 'Luigi (Brother & Ghost Hunter)', value: 'luigi.png' },
  { label: 'Princess Peach (Royal Crown)', value: 'peach.png' },
  { label: 'Captain Toad (Toad Brigade)', value: 'toad.png' },
  { label: 'Yoshi (Tropical Companion)', value: 'yoshi.png' },
  { label: 'Professor E. Gadd (Inventor)', value: 'egadd.png' },
  { label: 'King Bowser (Koopa Boss)', value: 'bowser.png' },
  { label: 'Bowser Jr. (Airship Prince)', value: 'bowser_jr.png' },
  { label: 'Kamek (Magikoopa Wizard)', value: 'kamek.png' },
  { label: 'King Boo (Haunted Monarch)', value: 'king_boo.png' },
  { label: 'Goomba Raider (Trooper)', value: 'goomba.png' },
  { label: 'Shy Guy Bandit (Masked Rogue)', value: 'shyguy.png' },
  { label: 'Mushroom Kingdom Castle', value: 'peach_castle.png' },
  { label: 'Bowser Lava Fortress', value: 'bowser_fortress.png' },
];

export const MARIO_AVATAR_MAP: Record<string, string> = {
  // Mario (Hero)
  'valerius.png': MARIO_GENERATED_ASSETS.mario,
  'hero_vanguard.png': MARIO_GENERATED_ASSETS.mario,
  'hero_rogue.png': MARIO_GENERATED_ASSETS.mario,
  'mario.png': MARIO_GENERATED_ASSETS.mario,
  'npc_mario.png': MARIO_GENERATED_ASSETS.mario,
  'super_mario.png': MARIO_GENERATED_ASSETS.mario,
  'plumber.png': MARIO_GENERATED_ASSETS.mario,

  // Luigi
  'luigi.png': MARIO_GENERATED_ASSETS.luigi,
  'npc_luigi.png': MARIO_GENERATED_ASSETS.luigi,
  'hero_warden.png': MARIO_GENERATED_ASSETS.luigi,
  'guard.png': MARIO_GENERATED_ASSETS.luigi,
  'npc_gorim.png': MARIO_GENERATED_ASSETS.luigi,

  // Princess Peach
  'peach.png': MARIO_GENERATED_ASSETS.peach,
  'npc_peach.png': MARIO_GENERATED_ASSETS.peach,
  'princess.png': MARIO_GENERATED_ASSETS.peach,
  'king_alaric.png': MARIO_GENERATED_ASSETS.peach,
  'daisy.png': MARIO_GENERATED_ASSETS.peach,
  'rosalina.png': MARIO_GENERATED_ASSETS.peach,
  'hero_mage.png': MARIO_GENERATED_ASSETS.peach,

  // Captain Toad
  'toad.png': MARIO_GENERATED_ASSETS.toad,
  'npc_toad.png': MARIO_GENERATED_ASSETS.toad,
  'toadette.png': MARIO_GENERATED_ASSETS.toad,
  'toadsworth.png': MARIO_GENERATED_ASSETS.toad,
  'npc_eldric.png': MARIO_GENERATED_ASSETS.toad,
  'merchant.png': MARIO_GENERATED_ASSETS.toad,
  'npc_bram.png': MARIO_GENERATED_ASSETS.toad,

  // Yoshi
  'yoshi.png': MARIO_GENERATED_ASSETS.yoshi,
  'npc_yoshi.png': MARIO_GENERATED_ASSETS.yoshi,

  // Professor E. Gadd
  'egadd.png': MARIO_GENERATED_ASSETS.egadd,
  'npc_egadd.png': MARIO_GENERATED_ASSETS.egadd,
  'professor.png': MARIO_GENERATED_ASSETS.egadd,
  'npc_elara.png': MARIO_GENERATED_ASSETS.egadd,
  'alchemist.png': MARIO_GENERATED_ASSETS.egadd,
  'elder.png': MARIO_GENERATED_ASSETS.egadd,

  // King Bowser
  'bowser.png': MARIO_GENERATED_ASSETS.bowser,
  'npc_bowser.png': MARIO_GENERATED_ASSETS.bowser,
  'orc_warlord.png': MARIO_GENERATED_ASSETS.bowser,
  'orc_chief.png': MARIO_GENERATED_ASSETS.bowser,
  'dragon.png': MARIO_GENERATED_ASSETS.bowser,

  // Bowser Jr.
  'bowser_jr.png': MARIO_GENERATED_ASSETS.bowserJr,
  'npc_bowser_jr.png': MARIO_GENERATED_ASSETS.bowserJr,
  'koopa.png': MARIO_GENERATED_ASSETS.bowserJr,
  'orc.png': MARIO_GENERATED_ASSETS.bowserJr,
  'wolf.png': MARIO_GENERATED_ASSETS.bowserJr,

  // Kamek (Magikoopa)
  'kamek.png': MARIO_GENERATED_ASSETS.kamek,
  'npc_kamek.png': MARIO_GENERATED_ASSETS.kamek,
  'magikoopa.png': MARIO_GENERATED_ASSETS.kamek,
  'necromancer.png': MARIO_GENERATED_ASSETS.kamek,
  'crawler.png': MARIO_GENERATED_ASSETS.kamek,

  // King Boo
  'king_boo.png': MARIO_GENERATED_ASSETS.kingBoo,
  'npc_king_boo.png': MARIO_GENERATED_ASSETS.kingBoo,
  'boo.png': MARIO_GENERATED_ASSETS.kingBoo,
  'ghost.png': MARIO_GENERATED_ASSETS.kingBoo,
  'skeleton.png': MARIO_GENERATED_ASSETS.kingBoo,
  'horror.png': MARIO_GENERATED_ASSETS.kingBoo,

  // Goomba
  'goomba.png': MARIO_GENERATED_ASSETS.goomba,
  'npc_goomba.png': MARIO_GENERATED_ASSETS.goomba,
  'goblin.png': MARIO_GENERATED_ASSETS.goomba,

  // Shy Guy
  'shyguy.png': MARIO_GENERATED_ASSETS.shyguy,
  'shy_guy.png': MARIO_GENERATED_ASSETS.shyguy,
  'npc_shyguy.png': MARIO_GENERATED_ASSETS.shyguy,
  'bandit.png': MARIO_GENERATED_ASSETS.shyguy,
  'npc_silas.png': MARIO_GENERATED_ASSETS.shyguy,
  'wario.png': MARIO_GENERATED_ASSETS.shyguy,
  'waluigi.png': MARIO_GENERATED_ASSETS.shyguy,

  // Landmarks & Kingdom Locations
  'temple_sun.png': MARIO_GENERATED_ASSETS.kingdomBackdrop,
  'farm_barn.png': MARIO_GENERATED_ASSETS.kingdomBackdrop,
  'woodcutting.png': MARIO_GENERATED_ASSETS.kingdomBackdrop,
  'fishing.png': MARIO_GENERATED_ASSETS.kingdomBackdrop,
  'crest_alerion.png': MARIO_GENERATED_ASSETS.kingdomBackdrop,
  'crest_eldoria.png': MARIO_GENERATED_ASSETS.kingdomBackdrop,
  'peach_castle.png': MARIO_GENERATED_ASSETS.kingdomBackdrop,
  'mine_entrance.png': MARIO_GENERATED_ASSETS.lavaFortressBg,
  'tower_magic.png': MARIO_GENERATED_ASSETS.lavaFortressBg,
  'crest_ironhold.png': MARIO_GENERATED_ASSETS.lavaFortressBg,
  'bowser_fortress.png': MARIO_GENERATED_ASSETS.lavaFortressBg,
};

const LEGACY_BOXED_MARIO_PORTRAITS: Record<string, string> = {
  '/assets/mario/hero_plumber.jpg': MARIO_GENERATED_ASSETS.mario,
  '/assets/mario/ally_princess.jpg': MARIO_GENERATED_ASSETS.peach,
  '/assets/mario/ally_yoshi.jpg': MARIO_GENERATED_ASSETS.yoshi,
  '/assets/mario/villain_koopa.jpg': MARIO_GENERATED_ASSETS.bowser,
};

const LEGACY_TYMERIA_PORTRAIT_TO_MARIO: Record<string, string> = {
  lowres_hero_spellblade: MARIO_GENERATED_ASSETS.mario,
  lowres_hero_knight: MARIO_GENERATED_ASSETS.mario,
  lowres_hero_rogue: MARIO_GENERATED_ASSETS.luigi,
  lowres_hero_warden: MARIO_GENERATED_ASSETS.yoshi,
  lowres_hero_mage: MARIO_GENERATED_ASSETS.peach,
  lowres_npc_eldric: MARIO_GENERATED_ASSETS.toad,
  lowres_npc_elara: MARIO_GENERATED_ASSETS.egadd,
  lowres_mob_goblin: MARIO_GENERATED_ASSETS.goomba,
  lowres_mob_bandit: MARIO_GENERATED_ASSETS.shyguy,
  lowres_mob_wolf: MARIO_GENERATED_ASSETS.bowserJr,
  lowres_landmark_shrine: MARIO_GENERATED_ASSETS.kingdomBackdrop,
  lowres_bg_realm: MARIO_GENERATED_ASSETS.kingdomBackdrop,
};

/**
 * Resolves a portrait reference (and optional character name/role hint) to a transparent 16-bit SNES Mario sprite.
 * Automatically upgrades old boxed /assets/mario/*.jpg portraits into transparent PNG cutouts while preserving
 * explicit custom uploads (data:, http(s):, blob:, or new /assets/mario/npc_*.png paths).
 */
export function resolveMarioAvatarUrl(filename: string = '', contextHint: string = ''): string | null {
  const trimmed = (filename || '').trim();
  const lower = trimmed.toLowerCase();

  // Auto-upgrade any legacy boxed Mario .jpg portrait paths stored in old saves
  if (LEGACY_BOXED_MARIO_PORTRAITS[lower]) {
    return LEGACY_BOXED_MARIO_PORTRAITS[lower];
  }

  if (
    lower.startsWith('data:') ||
    lower.startsWith('http://') ||
    lower.startsWith('https://') ||
    lower.startsWith('blob:') ||
    lower.startsWith('/assets/mario/')
  ) {
    return null;
  }

  // 1. Remap legacy Tymeria /assets/images/lowres_*.png portrait paths
  if (isLegacyTymeriaAssetPath(trimmed)) {
    for (const [token, marioUrl] of Object.entries(LEGACY_TYMERIA_PORTRAIT_TO_MARIO)) {
      if (lower.includes(token)) {
        return marioUrl;
      }
    }
  }

  // 2. Direct filename lookup first so explicit sprites like npc_luigi.png / kamek.png never misroute
  if (trimmed) {
    const clean = trimmed.split('/').pop() || trimmed;
    const key = clean.includes('.') ? clean.toLowerCase() : `${clean.toLowerCase()}.png`;
    if (MARIO_AVATAR_MAP[key]) {
      return MARIO_AVATAR_MAP[key];
    }
  }

  // 3. Context-aware Mario universe character matching (ordered from most specific to general)
  const hintText = `${trimmed} ${contextHint}`.toLowerCase();
  if (/\b(bowser\s*jr|junior|koopaling|shadow mario)\b/.test(hintText)) {
    return MARIO_GENERATED_ASSETS.bowserJr;
  }
  if (/\b(king\s*boo|boo|ghost|haunted|mansion|poltergeist|specter)\b/.test(hintText)) {
    return MARIO_GENERATED_ASSETS.kingBoo;
  }
  if (/\b(kamek|magikoopa|wizard|sorcerer|hex|spellcaster)\b/.test(hintText)) {
    return MARIO_GENERATED_ASSETS.kamek;
  }
  if (/\b(shy\s*guy|shyguy|snifit|bandit|cutthroat|broker|smuggler|masked)\b/.test(hintText)) {
    return MARIO_GENERATED_ASSETS.shyguy;
  }
  if (/\b(goomba|bob-?omb|piranha|paratroopa|foot soldier|grunt)\b/.test(hintText)) {
    return MARIO_GENERATED_ASSETS.goomba;
  }
  if (/\b(e\.?\s*gadd|egadd|professor|inventor|alchemist|observatory|scanner|scientist)\b/.test(hintText)) {
    return MARIO_GENERATED_ASSETS.egadd;
  }
  if (/\b(captain\s*toad|toad|toadette|toadsworth|shopkeeper|merchant|brigade)\b/.test(hintText)) {
    return MARIO_GENERATED_ASSETS.toad;
  }
  if (/\b(yoshi|egg|dinosaur|tropical|melon)\b/.test(hintText)) {
    return MARIO_GENERATED_ASSETS.yoshi;
  }
  if (/\b(luigi|green cap|flashlight|brother|ghost hunter)\b/.test(hintText)) {
    return MARIO_GENERATED_ASSETS.luigi;
  }
  if (/\b(peach|princess|daisy|rosalina|queen|royal|crown)\b/.test(hintText)) {
    return MARIO_GENERATED_ASSETS.peach;
  }
  if (/\b(mario|jumpman|plumber|cappy|red cap|hero)\b/.test(hintText)) {
    return MARIO_GENERATED_ASSETS.mario;
  }
  if (/\b(bowser|koopa|boom\s*boom|hammer\s*bro|dry\s*bones|thwomp|boss|villain|warlord)\b/.test(hintText)) {
    return MARIO_GENERATED_ASSETS.bowser;
  }
  if (/\b(fortress|lava|volcano|dungeon|airship|dark land|bowser'?s castle|mine|cave)\b/.test(hintText)) {
    return MARIO_GENERATED_ASSETS.lavaFortressBg;
  }
  if (/\b(kingdom|peach'?s castle|toad town|pipe|warp|star road|hill|garden|shrine)\b/.test(hintText)) {
    return MARIO_GENERATED_ASSETS.kingdomBackdrop;
  }

  // 4. Default Mushroom Kingdom fallback (never medieval fantasy)
  return MARIO_GENERATED_ASSETS.toad;
}

// All 8 Environment Themes re-imagined for the Mushroom Kingdom & Dark Lands
export const MARIO_ENVIRONMENT_THEMES: Record<EnvironmentThemeId, EnvironmentTheme> = {
  castle: {
    id: 'castle',
    name: "Peach's Castle",
    label: "Peach's Castle Grounds",
    subtitle: 'Sunlit spires, warp pipes & golden blocks',
    token: 'bg_city.jpg',
    standardImage: MARIO_GENERATED_ASSETS.kingdomBackdrop,
    skyColor: '#13315c',
    groundColor: '#174727',
    vignetteTint: 'rgba(245, 196, 80, 0.16)',
    accentColor: '#fde047',
    particles: 'fireflies',
  },
  town: {
    id: 'town',
    name: 'Toad Town',
    label: 'Toad Town Plaza',
    subtitle: 'Toadstool cottages & sparkling coins',
    token: 'bg_town.jpg',
    standardImage: MARIO_GENERATED_ASSETS.kingdomBackdrop,
    skyColor: '#183660',
    groundColor: '#1d4a2c',
    vignetteTint: 'rgba(235, 140, 62, 0.18)',
    accentColor: '#fbbf24',
    particles: 'dust',
  },
  forest: {
    id: 'forest',
    name: "Yoshi's Island",
    label: "Yoshi's Tropical Island",
    subtitle: 'Checkered hills, waterfalls & giant shrooms',
    token: 'bg_forest.jpg',
    standardImage: MARIO_GENERATED_ASSETS.kingdomBackdrop,
    skyColor: '#0e2d4d',
    groundColor: '#123e21',
    vignetteTint: 'rgba(52, 168, 83, 0.20)',
    accentColor: '#4ade80',
    particles: 'fireflies',
  },
  dungeon: {
    id: 'dungeon',
    name: "Bowser's Fortress",
    label: "Bowser's Lava Fortress",
    subtitle: 'Stone drawbridge, chains & bubbling magma',
    token: 'bg_dungeon.jpg',
    standardImage: MARIO_GENERATED_ASSETS.lavaFortressBg,
    skyColor: '#140806',
    groundColor: '#260d07',
    vignetteTint: 'rgba(220, 74, 24, 0.28)',
    accentColor: '#fb923c',
    particles: 'embers',
  },
  mountain: {
    id: 'mountain',
    name: 'Dark Land Peak',
    label: 'Dark Land Volcanic Keep',
    subtitle: 'Obsidian arches & rising magma embers',
    token: 'bg_mountain.jpg',
    standardImage: MARIO_GENERATED_ASSETS.lavaFortressBg,
    skyColor: '#11090b',
    groundColor: '#200f0d',
    vignetteTint: 'rgba(180, 56, 36, 0.26)',
    accentColor: '#f87171',
    particles: 'embers',
  },
  desert: {
    id: 'desert',
    name: 'Dry Dry Kingdom',
    label: 'Sunlit Toadstool Plains',
    subtitle: 'Golden sunset horizon & question blocks',
    token: 'bg_desert.jpg',
    standardImage: MARIO_GENERATED_ASSETS.kingdomBackdrop,
    skyColor: '#261a0a',
    groundColor: '#3a240e',
    vignetteTint: 'rgba(234, 158, 42, 0.24)',
    accentColor: '#facc15',
    particles: 'dust',
  },
  swamp: {
    id: 'swamp',
    name: 'Boo Woods',
    label: 'Boo Woods & Haunted Mansion',
    subtitle: 'Lantern-lit stone halls & spooky mist',
    token: 'bg_swamp.jpg',
    standardImage: MARIO_GENERATED_ASSETS.lavaFortressBg,
    skyColor: '#0d0919',
    groundColor: '#19102b',
    vignetteTint: 'rgba(124, 58, 237, 0.26)',
    accentColor: '#c084fc',
    particles: 'mist',
  },
  tundra: {
    id: 'tundra',
    name: 'Comet Observatory',
    label: 'Starlight Comet Observatory',
    subtitle: 'Celestial domes, Lumas & starlight',
    token: 'bg_tundra.jpg',
    standardImage: MARIO_GENERATED_ASSETS.kingdomBackdrop,
    skyColor: '#0b1e38',
    groundColor: '#123154',
    vignetteTint: 'rgba(96, 185, 250, 0.28)',
    accentColor: '#7dd3fc',
    particles: 'fireflies',
  },
};

export const MARIO_ENVIRONMENT_THEME_LIST: EnvironmentTheme[] = [
  MARIO_ENVIRONMENT_THEMES.castle,
  MARIO_ENVIRONMENT_THEMES.forest,
  MARIO_ENVIRONMENT_THEMES.town,
  MARIO_ENVIRONMENT_THEMES.dungeon,
  MARIO_ENVIRONMENT_THEMES.mountain,
  MARIO_ENVIRONMENT_THEMES.desert,
  MARIO_ENVIRONMENT_THEMES.swamp,
  MARIO_ENVIRONMENT_THEMES.tundra,
];

const toMarioTemplate = (id: BiomeType, theme: EnvironmentTheme): BackgroundTemplate => ({
  id,
  themeId: theme.id,
  token: theme.token,
  name: theme.label,
  subtitle: theme.subtitle,
  imageUrl: theme.standardImage,
  skyColor: theme.skyColor,
  groundColor: theme.groundColor,
  vignetteTint: theme.vignetteTint,
  accentColor: theme.accentColor,
  particles: theme.particles,
});

export const MARIO_BACKGROUND_TEMPLATE_LIST: BackgroundTemplate[] = [
  toMarioTemplate('city', MARIO_ENVIRONMENT_THEMES.castle),
  toMarioTemplate('forest', MARIO_ENVIRONMENT_THEMES.forest),
  toMarioTemplate('town', MARIO_ENVIRONMENT_THEMES.town),
  toMarioTemplate('dungeon', MARIO_ENVIRONMENT_THEMES.dungeon),
  toMarioTemplate('mountain', MARIO_ENVIRONMENT_THEMES.mountain),
  toMarioTemplate('desert', MARIO_ENVIRONMENT_THEMES.desert),
  toMarioTemplate('swamp', MARIO_ENVIRONMENT_THEMES.swamp),
  toMarioTemplate('tundra', MARIO_ENVIRONMENT_THEMES.tundra),
];

// Crisp 16x16 SNES Pixel-Art Mario Power-Up & Collectible Item Builder
const makeMarioItemSvg = (bg: string, border: string, pixels: string): string =>
  svgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="64" height="64" shape-rendering="crispEdges">
  <rect width="16" height="16" fill="#0d0b14" />
  <rect x="1" y="1" width="14" height="14" fill="${bg}" />
  <rect x="1" y="1" width="14" height="1" fill="${border}" opacity="0.75" />
  <rect x="1" y="1" width="1" height="14" fill="${border}" opacity="0.55" />
  <rect x="1" y="14" width="14" height="1" fill="#000000" opacity="0.6" />
  <rect x="14" y="1" width="1" height="14" fill="#000000" opacity="0.6" />
  ${pixels}
</svg>`);

const PIXEL_MUSHROOM = (capColor: string, spotColor: string) => `
  <rect x="5" y="3" width="6" height="1" fill="${capColor}" />
  <rect x="3" y="4" width="10" height="4" fill="${capColor}" />
  <rect x="4" y="8" width="8" height="1" fill="${capColor}" />
  <rect x="6" y="4" width="4" height="2" fill="${spotColor}" />
  <rect x="3" y="6" width="2" height="2" fill="${spotColor}" />
  <rect x="11" y="6" width="2" height="2" fill="${spotColor}" />
  <rect x="5" y="9" width="6" height="4" fill="#fde6c4" />
  <rect x="6" y="9" width="1" height="2" fill="#111827" />
  <rect x="9" y="9" width="1" height="2" fill="#111827" />
`;

const PIXEL_FIRE_FLOWER = (outer: string, mid: string, center: string) => `
  <rect x="5" y="3" width="6" height="5" fill="${outer}" />
  <rect x="4" y="4" width="8" height="3" fill="${outer}" />
  <rect x="5" y="4" width="6" height="3" fill="${mid}" />
  <rect x="6" y="5" width="4" height="1" fill="${center}" />
  <rect x="7" y="4" width="1" height="2" fill="#111827" />
  <rect x="8" y="4" width="1" height="2" fill="#111827" />
  <rect x="7" y="8" width="2" height="5" fill="#22c55e" />
  <rect x="4" y="10" width="3" height="2" fill="#16a34a" />
  <rect x="9" y="10" width="3" height="2" fill="#16a34a" />
`;

const PIXEL_SUPER_STAR = `
  <rect x="7" y="2" width="2" height="3" fill="#facc15" />
  <rect x="3" y="5" width="10" height="2" fill="#facc15" />
  <rect x="5" y="7" width="6" height="3" fill="#eab308" />
  <rect x="4" y="10" width="3" height="3" fill="#eab308" />
  <rect x="9" y="10" width="3" height="3" fill="#eab308" />
  <rect x="6" y="5" width="4" height="3" fill="#fef08a" />
  <rect x="6" y="6" width="1" height="2" fill="#111827" />
  <rect x="9" y="6" width="1" height="2" fill="#111827" />
`;

const PIXEL_GOLD_COIN = `
  <rect x="6" y="3" width="4" height="10" fill="#eab308" />
  <rect x="5" y="4" width="6" height="8" fill="#facc15" />
  <rect x="7" y="5" width="2" height="6" fill="#fef08a" />
  <rect x="7" y="6" width="1" height="4" fill="#ca8a04" />
`;

export const MARIO_ITEM_SVG_MAP: Record<string, string> = {
  // Fire Flower (replaces sword)
  sword: makeMarioItemSvg('#24120c', '#fb923c', PIXEL_FIRE_FLOWER('#ef4444', '#facc15', '#ffffff')),
  // Super Star Power (replaces greatsword)
  sword_great: makeMarioItemSvg('#241c0a', '#fde047', PIXEL_SUPER_STAR),
  // Classic Mario RPG Super Hammer (replaces hammer)
  hammer: makeMarioItemSvg('#1f150e', '#fbbf24', `
    <rect x="7" y="3" width="6" height="4" fill="#92400e" />
    <rect x="7" y="3" width="6" height="1" fill="#d97706" />
    <rect x="8" y="4" width="4" height="2" fill="#b45309" />
    <rect x="9" y="7" width="2" height="6" fill="#eab308" />
    <rect x="8" y="12" width="4" height="1" fill="#78350f" />
  `),
  // Green Koopa Shell (replaces bow)
  bow: makeMarioItemSvg('#0c2114', '#4ade80', `
    <rect x="5" y="4" width="6" height="2" fill="#22c55e" />
    <rect x="4" y="6" width="8" height="4" fill="#16a34a" />
    <rect x="6" y="6" width="4" height="2" fill="#4ade80" />
    <rect x="3" y="10" width="10" height="2" fill="#f8fafc" />
    <rect x="4" y="12" width="8" height="1" fill="#fde047" />
  `),
  // Ice Flower (replaces dagger)
  dagger: makeMarioItemSvg('#0b1e2e', '#38bdf8', PIXEL_FIRE_FLOWER('#0284c7', '#7dd3fc', '#ffffff')),
  // Super Mushroom Vest / Star Overalls (replaces armor_leather)
  armor_leather: makeMarioItemSvg('#102042', '#60a5fa', `
    <rect x="5" y="3" width="2" height="4" fill="#2563eb" />
    <rect x="9" y="3" width="2" height="4" fill="#2563eb" />
    <rect x="4" y="6" width="8" height="5" fill="#1d4ed8" />
    <rect x="5" y="7" width="1" height="1" fill="#facc15" />
    <rect x="10" y="7" width="1" height="1" fill="#facc15" />
    <rect x="4" y="11" width="3" height="2" fill="#1e40af" />
    <rect x="9" y="11" width="3" height="2" fill="#1e40af" />
  `),
  // Mario Hero Red Cap (replaces helmet)
  helmet: makeMarioItemSvg('#2b0c0c', '#f87171', `
    <rect x="5" y="4" width="6" height="2" fill="#ef4444" />
    <rect x="3" y="6" width="10" height="4" fill="#dc2626" />
    <rect x="6" y="5" width="4" height="3" fill="#ffffff" />
    <rect x="7" y="6" width="2" height="1" fill="#ef4444" />
    <rect x="3" y="10" width="11" height="2" fill="#991b1b" />
  `),
  // Peach's Star Brooch (replaces amulet)
  amulet: makeMarioItemSvg('#261124', '#f472b6', `
    <rect x="6" y="3" width="4" height="1" fill="#facc15" />
    <rect x="5" y="4" width="6" height="8" fill="#eab308" />
    <rect x="6" y="5" width="4" height="6" fill="#38bdf8" />
    <rect x="7" y="6" width="2" height="3" fill="#bae6fd" />
    <rect x="6" y="12" width="4" height="1" fill="#facc15" />
  `),
  // Super Star Invincibility Shield (replaces shield)
  shield: makeMarioItemSvg('#1f1a0a', '#facc15', PIXEL_SUPER_STAR),
  // Super Mushroom Healing Potions
  potion_red: makeMarioItemSvg('#260c0e', '#f87171', PIXEL_MUSHROOM('#ef4444', '#ffffff')),
  potion_red_small: makeMarioItemSvg('#260c0e', '#fca5a5', PIXEL_MUSHROOM('#f87171', '#ffffff')),
  potion_red_large: makeMarioItemSvg('#2b0b0b', '#ef4444', PIXEL_MUSHROOM('#dc2626', '#fef08a')),
  potion_red_epic: makeMarioItemSvg('#2b1a09', '#fde047', PIXEL_MUSHROOM('#f59e0b', '#ffffff')),
  // 1-Up Mushroom / FP Syrup
  potion_blue: makeMarioItemSvg('#0b2416', '#4ade80', PIXEL_MUSHROOM('#22c55e', '#ffffff')),
  potion_blue_small: makeMarioItemSvg('#0b2416', '#86efac', PIXEL_MUSHROOM('#4ade80', '#ffffff')),
  potion_blue_large: makeMarioItemSvg('#0c1b30', '#60a5fa', PIXEL_MUSHROOM('#3b82f6', '#ffffff')),
  // Fire & Ice Flower Herbs
  herb_red: makeMarioItemSvg('#24120c', '#f87171', PIXEL_FIRE_FLOWER('#ef4444', '#facc15', '#ffffff')),
  herb_blue: makeMarioItemSvg('#0b1e2e', '#38bdf8', PIXEL_FIRE_FLOWER('#38bdf8', '#bae6fd', '#ffffff')),
  // Golden ? Block (replaces ingot_iron)
  ingot_iron: makeMarioItemSvg('#261a08', '#facc15', `
    <rect x="3" y="3" width="10" height="10" fill="#eab308" />
    <rect x="4" y="4" width="8" height="8" fill="#facc15" />
    <rect x="4" y="4" width="1" height="1" fill="#78350f" />
    <rect x="11" y="4" width="1" height="1" fill="#78350f" />
    <rect x="4" y="11" width="1" height="1" fill="#78350f" />
    <rect x="11" y="11" width="1" height="1" fill="#78350f" />
    <rect x="6" y="5" width="4" height="1" fill="#ffffff" />
    <rect x="9" y="6" width="1" height="2" fill="#ffffff" />
    <rect x="7" y="7" width="2" height="1" fill="#ffffff" />
    <rect x="7" y="8" width="1" height="1" fill="#ffffff" />
    <rect x="7" y="10" width="2" height="1" fill="#ffffff" />
  `),
  // Gold Coin (replaces grain)
  grain: makeMarioItemSvg('#241b08', '#fde047', PIXEL_GOLD_COIN),
  // Honey Maple Syrup (replaces ale)
  ale: makeMarioItemSvg('#241608', '#fbbf24', `
    <rect x="6" y="3" width="4" height="2" fill="#f8fafc" />
    <rect x="4" y="5" width="8" height="8" fill="#d97706" />
    <rect x="5" y="6" width="6" height="6" fill="#f59e0b" />
    <rect x="6" y="7" width="4" height="3" fill="#fef08a" />
  `),
  // Yoshi Egg (replaces log_wood)
  log_wood: makeMarioItemSvg('#0f2114', '#86efac', `
    <rect x="6" y="3" width="4" height="2" fill="#ffffff" />
    <rect x="5" y="5" width="6" height="7" fill="#ffffff" />
    <rect x="6" y="12" width="4" height="1" fill="#e2e8f0" />
    <rect x="5" y="6" width="2" height="2" fill="#22c55e" />
    <rect x="8" y="8" width="2" height="2" fill="#22c55e" />
    <rect x="6" y="10" width="2" height="1" fill="#16a34a" />
  `),
  // Cheep-Cheep (replaces fish)
  fish: makeMarioItemSvg('#0b1e30', '#f87171', `
    <rect x="5" y="5" width="6" height="6" fill="#ef4444" />
    <rect x="6" y="8" width="5" height="3" fill="#fef3c7" />
    <rect x="11" y="7" width="2" height="2" fill="#facc15" />
    <rect x="3" y="6" width="2" height="4" fill="#facc15" />
    <rect x="9" y="6" width="1" height="1" fill="#111827" />
  `),
  // Peach's Royal Letter (replaces notebook)
  notebook: makeMarioItemSvg('#26111c', '#f472b6', `
    <rect x="3" y="4" width="10" height="8" fill="#fdf2f8" />
    <rect x="4" y="5" width="8" height="1" fill="#f9a8d4" />
    <rect x="7" y="7" width="2" height="2" fill="#ec4899" />
    <rect x="5" y="9" width="6" height="1" fill="#fbcfe8" />
  `),
  // Star Road Chronicle (replaces chronicle)
  chronicle: makeMarioItemSvg('#101730', '#fde047', `
    <rect x="3" y="4" width="10" height="8" fill="#1d4ed8" />
    <rect x="4" y="5" width="8" height="6" fill="#2563eb" />
    <rect x="7" y="6" width="2" height="4" fill="#fde047" />
    <rect x="6" y="7" width="4" height="2" fill="#fde047" />
  `),
  // Koopa Spell Tome (replaces book_evil)
  book_evil: makeMarioItemSvg('#260a10', '#fb923c', `
    <rect x="4" y="3" width="8" height="10" fill="#7c2d12" />
    <rect x="5" y="4" width="6" height="8" fill="#9a3412" />
    <rect x="7" y="6" width="2" height="2" fill="#fde047" />
    <rect x="6" y="9" width="4" height="1" fill="#fb923c" />
  `),
};

export const MARIO_DEFAULT_ITEM_SVG = makeMarioItemSvg('#241b08', '#facc15', PIXEL_GOLD_COIN);

export const MARIO_LORE_OVERWORLD_MAP = svgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 48" width="480" height="240" shape-rendering="crispEdges">
  <rect width="96" height="48" fill="#1d4ed8" />
  <rect x="1" y="1" width="94" height="46" fill="none" stroke="#facc15" stroke-width="1" />
  <rect x="6" y="10" width="84" height="30" fill="#22c55e" />
  <rect x="10" y="6" width="76" height="36" fill="#4ade80" />
  <rect x="16" y="28" width="14" height="4" fill="#fde68a" />
  <rect x="28" y="20" width="4" height="12" fill="#fde68a" />
  <rect x="28" y="18" width="26" height="4" fill="#fde68a" />
  <rect x="52" y="18" width="4" height="14" fill="#fde68a" />
  <rect x="52" y="28" width="24" height="4" fill="#fde68a" />
  <rect x="16" y="28" width="4" height="4" fill="#ef4444" />
  <rect x="36" y="18" width="4" height="4" fill="#ef4444" />
  <rect x="52" y="28" width="4" height="4" fill="#facc15" />
  <rect x="70" y="12" width="10" height="10" fill="#ffffff" />
  <rect x="72" y="8" width="6" height="4" fill="#ef4444" />
  <rect x="12" y="10" width="8" height="10" fill="#374151" />
  <rect x="14" y="14" width="4" height="4" fill="#fb923c" />
</svg>`);

export const MARIO_LORE_STAR_SEAL = svgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 48" width="480" height="240" shape-rendering="crispEdges">
  <rect width="96" height="48" fill="#0f172a" />
  <rect x="1" y="1" width="94" height="46" fill="none" stroke="#facc15" stroke-width="1" />
  <rect x="44" y="6" width="8" height="8" fill="#facc15" />
  <rect x="32" y="14" width="32" height="8" fill="#facc15" />
  <rect x="38" y="22" width="20" height="8" fill="#eab308" />
  <rect x="34" y="30" width="10" height="10" fill="#eab308" />
  <rect x="52" y="30" width="10" height="10" fill="#eab308" />
  <rect x="42" y="16" width="12" height="10" fill="#fef08a" />
  <rect x="43" y="18" width="2" height="6" fill="#0f172a" />
  <rect x="51" y="18" width="2" height="6" fill="#0f172a" />
</svg>`);

export const MARIO_PRESET_LORE_DRAWINGS = [
  { id: 'realm_sketch', label: 'Mushroom Kingdom Overworld Map', url: MARIO_LORE_OVERWORLD_MAP },
  { id: 'sun_seal', label: 'Golden Super Star Emblem', url: MARIO_LORE_STAR_SEAL },
  { id: 'sun_shrine', label: "Bowser's Lava Fortress", url: MARIO_GENERATED_ASSETS.lavaFortressBg },
  { id: 'realm_vista', label: 'Mushroom Kingdom Sunset Vista', url: MARIO_GENERATED_ASSETS.kingdomBackdrop },
];
