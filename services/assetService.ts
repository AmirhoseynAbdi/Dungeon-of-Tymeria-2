import React from 'react';
import {
  CustomBackgroundAsset,
  EnvironmentTheme,
  EnvironmentThemeId,
  StoryPackManifest,
} from '../types';
import {
  BACKGROUND_TEMPLATES,
  BACKGROUND_TEMPLATE_LIST,
  BiomeType,
  ENVIRONMENT_THEMES,
  ENVIRONMENT_THEME_LIST,
} from '../static/backgroundData';
import {
  ResolvedStageBackground,
  resolveBiomeFromText,
  resolveEnvironmentThemeId,
  resolveStageBackground as resolveStageBgPure,
} from './backgroundService';
import {
  GOTHAM_BACKGROUND_TEMPLATE_LIST,
  GOTHAM_DEFAULT_ITEM_SVG,
  GOTHAM_ENVIRONMENT_THEMES,
  GOTHAM_ENVIRONMENT_THEME_LIST,
  GOTHAM_GENERATED_ASSETS,
  GOTHAM_ITEM_SVG_MAP,
  GOTHAM_PRESET_LORE_DRAWINGS,
  GOTHAM_PRESET_PORTRAITS,
  PackAssetThemeId,
  isLegacyTymeriaAssetPath,
  resolveGothamAvatarUrl,
  resolveLegacyTymeriaBgTheme,
  resolvePackAssetTheme,
} from './gothamAssetPack';
import {
  MARIO_BACKGROUND_TEMPLATE_LIST,
  MARIO_DEFAULT_ITEM_SVG,
  MARIO_ENVIRONMENT_THEMES,
  MARIO_ENVIRONMENT_THEME_LIST,
  MARIO_GENERATED_ASSETS,
  MARIO_ITEM_SVG_MAP,
  MARIO_PRESET_LORE_DRAWINGS,
  MARIO_PRESET_PORTRAITS,
  resolveMarioAvatarUrl,
} from './marioAssetPack';

export type { BiomeType } from '../static/backgroundData';
export type { PackAssetThemeId } from './gothamAssetPack';
export {
  BACKGROUND_TEMPLATES,
  BACKGROUND_TEMPLATE_LIST,
  ENVIRONMENT_THEMES,
  ENVIRONMENT_THEME_LIST,
} from '../static/backgroundData';
export type { ResolvedStageBackground } from './backgroundService';

const svgDataUri = (svgContent: string): string =>
  `data:image/svg+xml;utf8,${encodeURIComponent(svgContent.trim())}`;

// Handmade 16-bit dark-fantasy transparent character cutouts, monsters, landmarks & realm vista
export const GENERATED_ASSETS = {
  valerius: '/assets/images/lowres_hero_spellblade.png',
  heroVanguard: '/assets/images/lowres_hero_knight.png',
  heroRogue: '/assets/images/lowres_hero_rogue.png',
  heroMage: '/assets/images/lowres_hero_mage.png',
  heroWarden: '/assets/images/lowres_hero_warden.png',
  kingAlaric: '/assets/images/lowres_npc_alaric.png',
  captainGorim: '/assets/images/lowres_npc_gorim.png',
  eldric: '/assets/images/lowres_npc_eldric.png',
  silasBroker: '/assets/images/lowres_npc_silas.png',
  elara: '/assets/images/lowres_npc_elara.png',
  innkeeperBram: '/assets/images/lowres_npc_bram.png',
  orcWarlord: '/assets/images/lowres_mob_warlord.png',
  goblinRaider: '/assets/images/lowres_mob_goblin.png',
  banditCutthroat: '/assets/images/lowres_mob_bandit.png',
  restlessSpecter: '/assets/images/lowres_mob_specter.png',
  direWolf: '/assets/images/lowres_mob_wolf.png',
  restlessSkeleton: '/assets/images/lowres_mob_skeleton.png',
  sunShrine: '/assets/images/lowres_landmark_shrine.png',
  realmBackdrop: '/assets/images/lowres_bg_realm.png',
};

const normalizePublicImagePath = (ref: string): string => {
  if (ref.startsWith('/src/assets/images/lowres_')) {
    return ref.replace('/src/assets/images/', '/assets/images/');
  }
  return ref;
};

export const BIOME_URLS: Record<BiomeType, string> = {
  forest: BACKGROUND_TEMPLATES.forest.imageUrl,
  desert: BACKGROUND_TEMPLATES.desert.imageUrl,
  mountain: BACKGROUND_TEMPLATES.mountain.imageUrl,
  dungeon: BACKGROUND_TEMPLATES.dungeon.imageUrl,
  swamp: BACKGROUND_TEMPLATES.swamp.imageUrl,
  tundra: BACKGROUND_TEMPLATES.tundra.imageUrl,
  city: BACKGROUND_TEMPLATES.city.imageUrl,
  town: BACKGROUND_TEMPLATES.town.imageUrl,
};

const makePortraitSvg = (
  bgTop: string,
  bgBottom: string,
  accent: string,
  pixelBlocks: string,
  title: string
): string =>
  svgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 36" width="256" height="288" shape-rendering="crispEdges">
  <rect width="32" height="36" fill="${bgBottom}" />
  <rect x="0" y="0" width="32" height="18" fill="${bgTop}" />
  <rect x="1" y="1" width="30" height="34" fill="none" stroke="${accent}" stroke-width="1" opacity="0.55" />
  <rect x="2" y="2" width="2" height="2" fill="${accent}" />
  <rect x="28" y="2" width="2" height="2" fill="${accent}" />
  <rect x="2" y="32" width="2" height="2" fill="${accent}" />
  <rect x="28" y="32" width="2" height="2" fill="${accent}" />
  ${pixelBlocks}
  <rect x="3" y="28" width="26" height="5" fill="#090705" />
  <rect x="4" y="29" width="24" height="3" fill="${accent}" opacity="0.18" />
  <title>${title}</title>
</svg>`);

// Crisp 16x16 grid pixel-art item sprite builder
const makePixelItemSvg = (bg: string, border: string, pixels: string): string =>
  svgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="64" height="64" shape-rendering="crispEdges">
  <rect width="16" height="16" fill="#090705" />
  <rect x="1" y="1" width="14" height="14" fill="${bg}" />
  <rect x="1" y="1" width="14" height="1" fill="${border}" opacity="0.65" />
  <rect x="1" y="1" width="1" height="14" fill="${border}" opacity="0.45" />
  <rect x="1" y="14" width="14" height="1" fill="#000000" opacity="0.6" />
  <rect x="14" y="1" width="1" height="14" fill="#000000" opacity="0.6" />
  ${pixels}
</svg>`);

const AVATAR_MAP: Record<string, string> = {
  'valerius.png': GENERATED_ASSETS.valerius,
  'hero_vanguard.png': GENERATED_ASSETS.heroVanguard,
  'hero_rogue.png': GENERATED_ASSETS.heroRogue,
  'hero_mage.png': GENERATED_ASSETS.heroMage,
  'hero_warden.png': GENERATED_ASSETS.heroWarden,
  'npc_eldric.png': GENERATED_ASSETS.eldric,
  'npc_silas.png': GENERATED_ASSETS.silasBroker,
  'silas.png': GENERATED_ASSETS.silasBroker,
  'npc_elara.png': GENERATED_ASSETS.elara,
  'npc_bram.png': GENERATED_ASSETS.innkeeperBram,
  'bram.png': GENERATED_ASSETS.innkeeperBram,
  'innkeeper.png': GENERATED_ASSETS.innkeeperBram,
  'goblin.png': GENERATED_ASSETS.goblinRaider,
  'orc.png': GENERATED_ASSETS.orcWarlord,
  'orc_chief.png': GENERATED_ASSETS.orcWarlord,
  'orc_warlord.png': GENERATED_ASSETS.orcWarlord,
  'npc_gorim.png': GENERATED_ASSETS.captainGorim,
  'king_alaric.png': GENERATED_ASSETS.kingAlaric,
  'wolf.png': GENERATED_ASSETS.direWolf,
  'bandit.png': GENERATED_ASSETS.banditCutthroat,
  'ghost.png': GENERATED_ASSETS.restlessSpecter,
  'specter.png': GENERATED_ASSETS.restlessSpecter,
  'necromancer.png': GENERATED_ASSETS.restlessSpecter,
  'crawler.png': GENERATED_ASSETS.direWolf,
  'horror.png': GENERATED_ASSETS.orcWarlord,
  'temple_sun.png': GENERATED_ASSETS.sunShrine,
  'mine_entrance.png': GENERATED_ASSETS.sunShrine,
  'farm_barn.png': GENERATED_ASSETS.sunShrine,
  'woodcutting.png': GENERATED_ASSETS.sunShrine,
  'fishing.png': GENERATED_ASSETS.sunShrine,
  'tower_magic.png': GENERATED_ASSETS.sunShrine,
  'crest_ironhold.png': GENERATED_ASSETS.sunShrine,
  'crest_alerion.png': GENERATED_ASSETS.sunShrine,
  'crest_eldoria.png': GENERATED_ASSETS.sunShrine,
  'elder.png': GENERATED_ASSETS.kingAlaric,
  'merchant.png': GENERATED_ASSETS.eldric,
  'broker.png': GENERATED_ASSETS.silasBroker,
  'guard.png': GENERATED_ASSETS.captainGorim,
  'alchemist.png': GENERATED_ASSETS.elara,
  'skeleton.png': GENERATED_ASSETS.restlessSkeleton,
  'dragon.png': GENERATED_ASSETS.orcWarlord,
};

const PIXEL_POTION = (liquid: string, highlight: string) => `
  <rect x="6" y="3" width="4" height="1" fill="#c28d53" />
  <rect x="7" y="4" width="2" height="2" fill="#cbd5e1" />
  <rect x="5" y="6" width="6" height="1" fill="#e2e8f0" />
  <rect x="4" y="7" width="8" height="5" fill="${liquid}" />
  <rect x="5" y="12" width="6" height="1" fill="${liquid}" />
  <rect x="5" y="8" width="2" height="2" fill="${highlight}" />
  <rect x="4" y="7" width="1" height="5" fill="#090705" opacity="0.3" />
  <rect x="11" y="7" width="1" height="5" fill="#090705" opacity="0.45" />
`;

const PIXEL_HERB = (blossom: string, tip: string) => `
  <rect x="7" y="9" width="2" height="4" fill="#3f8f4e" />
  <rect x="5" y="8" width="2" height="2" fill="#2e723d" />
  <rect x="9" y="8" width="2" height="2" fill="#2e723d" />
  <rect x="6" y="4" width="4" height="4" fill="${blossom}" />
  <rect x="5" y="5" width="6" height="2" fill="${blossom}" />
  <rect x="7" y="5" width="2" height="1" fill="${tip}" />
`;

const ITEM_SVG_MAP: Record<string, string> = {
  sword: makePixelItemSvg('#1b1612', '#d4d4d8', `
    <rect x="11" y="3" width="2" height="2" fill="#f8fafc" />
    <rect x="10" y="4" width="2" height="2" fill="#e2e8f0" />
    <rect x="9" y="5" width="2" height="2" fill="#cbd5e1" />
    <rect x="8" y="6" width="2" height="2" fill="#e2e8f0" />
    <rect x="7" y="7" width="2" height="2" fill="#94a3b8" />
    <rect x="5" y="8" width="4" height="1" fill="#dfb563" />
    <rect x="7" y="9" width="1" height="3" fill="#dfb563" />
    <rect x="5" y="10" width="2" height="2" fill="#7c4a21" />
    <rect x="3" y="12" width="2" height="1" fill="#dfb563" />
  `),
  sword_great: makePixelItemSvg('#241a12', '#dfb563', `
    <rect x="11" y="2" width="2" height="3" fill="#fef08a" />
    <rect x="10" y="3" width="2" height="3" fill="#e2e8f0" />
    <rect x="9" y="5" width="2" height="2" fill="#f8fafc" />
    <rect x="8" y="6" width="2" height="2" fill="#cbd5e1" />
    <rect x="7" y="7" width="2" height="2" fill="#94a3b8" />
    <rect x="4" y="8" width="6" height="1" fill="#f59e0b" />
    <rect x="6" y="9" width="2" height="2" fill="#b45309" />
    <rect x="4" y="11" width="2" height="2" fill="#78350f" />
    <rect x="3" y="12" width="2" height="2" fill="#fbbf24" />
  `),
  hammer: makePixelItemSvg('#1f1a18', '#fb923c', `
    <rect x="8" y="3" width="5" height="4" fill="#94a3b8" />
    <rect x="9" y="3" width="3" height="1" fill="#e2e8f0" />
    <rect x="10" y="7" width="2" height="1" fill="#64748b" />
    <rect x="7" y="7" width="2" height="2" fill="#8b5a2b" />
    <rect x="6" y="8" width="2" height="2" fill="#8b5a2b" />
    <rect x="5" y="9" width="2" height="2" fill="#6e441e" />
    <rect x="4" y="10" width="2" height="2" fill="#6e441e" />
    <rect x="3" y="11" width="2" height="2" fill="#dfb563" />
  `),
  bow: makePixelItemSvg('#161c12', '#a3e635', `
    <rect x="10" y="3" width="2" height="1" fill="#b45309" />
    <rect x="11" y="4" width="1" height="3" fill="#d97706" />
    <rect x="10" y="7" width="1" height="2" fill="#b45309" />
    <rect x="8" y="9" width="2" height="1" fill="#d97706" />
    <rect x="5" y="10" width="3" height="1" fill="#b45309" />
    <rect x="4" y="11" width="2" height="1" fill="#78350f" />
    <rect x="5" y="4" width="1" height="7" fill="#e7e5e4" opacity="0.7" />
    <rect x="4" y="7" width="8" height="1" fill="#facc15" />
    <rect x="11" y="6" width="2" height="3" fill="#e2e8f0" />
  `),
  dagger: makePixelItemSvg('#141b24', '#38bdf8', `
    <rect x="10" y="4" width="2" height="2" fill="#bae6fd" />
    <rect x="9" y="5" width="2" height="2" fill="#38bdf8" />
    <rect x="8" y="6" width="2" height="2" fill="#0284c7" />
    <rect x="6" y="8" width="3" height="1" fill="#dfb563" />
    <rect x="5" y="9" width="2" height="2" fill="#78350f" />
    <rect x="4" y="11" width="2" height="1" fill="#dfb563" />
  `),
  armor_leather: makePixelItemSvg('#2b180c', '#d97706', `
    <rect x="4" y="3" width="3" height="2" fill="#b45309" />
    <rect x="9" y="3" width="3" height="2" fill="#b45309" />
    <rect x="5" y="5" width="6" height="7" fill="#92400e" />
    <rect x="3" y="5" width="2" height="3" fill="#78350f" />
    <rect x="11" y="5" width="2" height="3" fill="#78350f" />
    <rect x="6" y="6" width="4" height="1" fill="#dfb563" />
    <rect x="6" y="9" width="4" height="1" fill="#dfb563" />
    <rect x="7" y="5" width="2" height="7" fill="#451a03" opacity="0.45" />
  `),
  shield: makePixelItemSvg('#161e2e', '#eab308', `
    <rect x="4" y="3" width="8" height="5" fill="#475569" />
    <rect x="5" y="8" width="6" height="3" fill="#334155" />
    <rect x="6" y="11" width="4" height="1" fill="#1e293b" />
    <rect x="7" y="12" width="2" height="1" fill="#1e293b" />
    <rect x="4" y="3" width="8" height="1" fill="#dfb563" />
    <rect x="7" y="4" width="2" height="7" fill="#dfb563" />
    <rect x="5" y="6" width="6" height="2" fill="#dfb563" />
  `),
  helmet: makePixelItemSvg('#181d26', '#cbd5e1', `
    <rect x="5" y="3" width="6" height="2" fill="#cbd5e1" />
    <rect x="4" y="5" width="8" height="5" fill="#64748b" />
    <rect x="5" y="10" width="2" height="3" fill="#475569" />
    <rect x="9" y="10" width="2" height="3" fill="#475569" />
    <rect x="5" y="7" width="6" height="1" fill="#090705" />
    <rect x="7" y="4" width="2" height="7" fill="#dfb563" />
  `),
  amulet: makePixelItemSvg('#21162a', '#dfb563', `
    <rect x="6" y="3" width="4" height="1" fill="#dfb563" />
    <rect x="5" y="4" width="1" height="2" fill="#dfb563" />
    <rect x="10" y="4" width="1" height="2" fill="#dfb563" />
    <rect x="6" y="6" width="4" height="5" fill="#dfb563" />
    <rect x="7" y="7" width="2" height="3" fill="#f59e0b" />
    <rect x="7" y="7" width="1" height="1" fill="#fef08a" />
    <rect x="7" y="11" width="2" height="1" fill="#b45309" />
  `),
  potion_red: makePixelItemSvg('#2b0c0c', '#f87171', PIXEL_POTION('#dc2626', '#fca5a5')),
  potion_red_small: makePixelItemSvg('#2b0c0c', '#fca5a5', PIXEL_POTION('#ef4444', '#fecaca')),
  potion_red_large: makePixelItemSvg('#330b0b', '#ef4444', PIXEL_POTION('#b91c1c', '#f87171')),
  potion_red_epic: makePixelItemSvg('#33120b', '#fbbf24', PIXEL_POTION('#dc2626', '#fde047')),
  potion_blue: makePixelItemSvg('#101d38', '#60a5fa', PIXEL_POTION('#2563eb', '#93c5fd')),
  potion_blue_small: makePixelItemSvg('#101d38', '#93c5fd', PIXEL_POTION('#3b82f6', '#bfdbfe')),
  potion_blue_large: makePixelItemSvg('#0c1733', '#3b82f6', PIXEL_POTION('#1d4ed8', '#60a5fa')),
  herb_red: makePixelItemSvg('#0f2918', '#f87171', PIXEL_HERB('#ef4444', '#fca5a5')),
  herb_blue: makePixelItemSvg('#0d1c2e', '#38bdf8', PIXEL_HERB('#38bdf8', '#e0f2fe')),
  ingot_iron: makePixelItemSvg('#1e1e22', '#d4d4d8', `
    <rect x="5" y="6" width="6" height="2" fill="#e2e8f0" />
    <rect x="4" y="8" width="8" height="3" fill="#94a3b8" />
    <rect x="3" y="11" width="10" height="2" fill="#64748b" />
    <rect x="5" y="7" width="4" height="1" fill="#ffffff" />
  `),
  grain: makePixelItemSvg('#291907', '#facc15', `
    <rect x="7" y="4" width="2" height="9" fill="#eab308" />
    <rect x="5" y="4" width="2" height="2" fill="#fde047" />
    <rect x="9" y="5" width="2" height="2" fill="#fde047" />
    <rect x="5" y="7" width="2" height="2" fill="#facc15" />
    <rect x="9" y="8" width="2" height="2" fill="#facc15" />
  `),
  ale: makePixelItemSvg('#2b1507', '#fbbf24', `
    <rect x="4" y="4" width="7" height="2" fill="#fef3c7" />
    <rect x="4" y="6" width="7" height="7" fill="#b45309" />
    <rect x="5" y="7" width="5" height="5" fill="#d97706" />
    <rect x="11" y="7" width="2" height="4" fill="#92400e" />
    <rect x="11" y="8" width="1" height="2" fill="#2b1507" />
  `),
  log_wood: makePixelItemSvg('#21130a', '#c2834b', `
    <rect x="3" y="6" width="10" height="5" fill="#7c4a21" />
    <rect x="4" y="6" width="8" height="2" fill="#a1622e" />
    <rect x="3" y="7" width="2" height="3" fill="#d6a56e" />
    <rect x="6" y="8" width="5" height="1" fill="#4f2c11" />
  `),
  fish: makePixelItemSvg('#0b1e2b', '#67e8f9', `
    <rect x="5" y="6" width="6" height="4" fill="#38bdf8" />
    <rect x="6" y="5" width="4" height="1" fill="#7dd3fc" />
    <rect x="11" y="7" width="2" height="2" fill="#7dd3fc" />
    <rect x="3" y="6" width="2" height="1" fill="#0284c7" />
    <rect x="3" y="9" width="2" height="1" fill="#0284c7" />
    <rect x="4" y="7" width="1" height="2" fill="#0284c7" />
    <rect x="10" y="7" width="1" height="1" fill="#090705" />
  `),
  notebook: makePixelItemSvg('#24180d', '#e2b86b', `
    <rect x="4" y="3" width="8" height="10" fill="#8b5a2b" />
    <rect x="5" y="4" width="6" height="8" fill="#f4ead5" />
    <rect x="4" y="3" width="2" height="10" fill="#5c3615" />
    <rect x="6" y="6" width="4" height="1" fill="#7c4a21" />
    <rect x="6" y="8" width="3" height="1" fill="#7c4a21" />
  `),
  chronicle: makePixelItemSvg('#1d1329', '#c084fc', `
    <rect x="3" y="4" width="5" height="9" fill="#581c87" />
    <rect x="8" y="4" width="5" height="9" fill="#6b21a8" />
    <rect x="4" y="5" width="3" height="7" fill="#f3e8ff" />
    <rect x="9" y="5" width="3" height="7" fill="#e9d5ff" />
    <rect x="7" y="4" width="2" height="9" fill="#dfb563" />
  `),
  book_evil: makePixelItemSvg('#290a14', '#f43f5e', `
    <rect x="4" y="3" width="8" height="10" fill="#4c0519" />
    <rect x="5" y="4" width="6" height="8" fill="#881337" />
    <rect x="7" y="6" width="2" height="2" fill="#fda4af" />
    <rect x="6" y="9" width="4" height="1" fill="#f43f5e" />
  `),
};

export const LORE_DRAWING_REALM_SKETCH = svgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 48" width="480" height="240" shape-rendering="crispEdges">
  <rect width="96" height="48" fill="#17120c" />
  <rect x="1" y="1" width="94" height="46" fill="none" stroke="#dfb563" stroke-width="1" />
  <rect x="3" y="3" width="90" height="42" fill="#211911" />
  <!-- Pixel Mountains -->
  <rect x="10" y="32" width="16" height="4" fill="#3a2e22" />
  <rect x="13" y="28" width="10" height="4" fill="#473828" />
  <rect x="16" y="24" width="4" height="4" fill="#dfb563" opacity="0.65" />
  <rect x="26" y="30" width="22" height="6" fill="#33271b" />
  <rect x="30" y="24" width="14" height="6" fill="#4b3a29" />
  <rect x="34" y="18" width="6" height="6" fill="#634d36" />
  <rect x="36" y="14" width="2" height="4" fill="#ef4444" />
  <!-- Pixel Compass -->
  <rect x="74" y="10" width="2" height="14" fill="#dfb563" />
  <rect x="68" y="16" width="14" height="2" fill="#dfb563" />
  <rect x="73" y="15" width="4" height="4" fill="#f4ead5" />
  <!-- Pixel Dotted Trail -->
  <rect x="10" y="39" width="6" height="2" fill="#e7cfa0" />
  <rect x="20" y="37" width="6" height="2" fill="#e7cfa0" />
  <rect x="30" y="39" width="6" height="2" fill="#e7cfa0" />
  <rect x="42" y="37" width="6" height="2" fill="#e7cfa0" />
  <rect x="54" y="38" width="6" height="2" fill="#e7cfa0" />
  <rect x="66" y="36" width="6" height="2" fill="#e7cfa0" />
  <rect x="78" y="35" width="8" height="2" fill="#dfb563" />
</svg>`);

export const LORE_DRAWING_SUN_SEAL = svgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 48" width="480" height="240" shape-rendering="crispEdges">
  <rect width="96" height="48" fill="#15101c" />
  <rect x="1" y="1" width="94" height="46" fill="none" stroke="#c084fc" stroke-width="1" />
  <rect x="36" y="12" width="24" height="24" fill="none" stroke="#dfb563" stroke-width="2" />
  <rect x="42" y="18" width="12" height="12" fill="#dfb563" opacity="0.3" />
  <rect x="47" y="8" width="2" height="32" fill="#dfb563" />
  <rect x="32" y="23" width="32" height="2" fill="#dfb563" />
  <rect x="45" y="21" width="6" height="6" fill="#fef08a" />
</svg>`);

export const PRESET_LORE_DRAWINGS = [
  { id: 'realm_sketch', label: 'Northern March Pixel Map', url: LORE_DRAWING_REALM_SKETCH },
  { id: 'sun_seal', label: 'Sun-Crown Pixel Sigil', url: LORE_DRAWING_SUN_SEAL },
  { id: 'sun_shrine', label: 'Shrine of the Sun Pixel Art', url: GENERATED_ASSETS.sunShrine },
  { id: 'realm_vista', label: 'Dark Fantasy Pixel Vista', url: GENERATED_ASSETS.realmBackdrop },
];

const DEFAULT_ITEM_SVG = makePixelItemSvg('#1b1612', '#dfb563', `
  <rect x="7" y="3" width="2" height="10" fill="#dfb563" />
  <rect x="3" y="7" width="10" height="2" fill="#dfb563" />
  <rect x="6" y="6" width="4" height="4" fill="#fef08a" />
`);

const DEFAULT_AVATAR_SVG = makePortraitSvg(
  '#241d17',
  '#120f0c',
  '#dfb563',
  `
    <rect x="12" y="7" width="8" height="8" fill="#dfb563" />
    <rect x="13" y="9" width="2" height="2" fill="#120f0c" />
    <rect x="17" y="9" width="2" height="2" fill="#120f0c" />
    <rect x="9" y="16" width="14" height="10" fill="#8b6b38" />
    <rect x="11" y="17" width="10" height="8" fill="#dfb563" opacity="0.5" />
  `,
  'ADVENTURER'
);

const DEFAULT_PRESET_PORTRAITS: Array<{ label: string; value: string }> = [
  { label: 'Spellblade (Hero)', value: 'valerius.png' },
  { label: 'Crown Vanguard', value: 'hero_vanguard.png' },
  { label: 'Shadow Rogue', value: 'hero_rogue.png' },
  { label: 'Arcane Mage', value: 'hero_mage.png' },
  { label: 'Frontier Warden', value: 'hero_warden.png' },
  { label: 'High King Alaric', value: 'king_alaric.png' },
  { label: 'Captain Gorim / Watch', value: 'npc_gorim.png' },
  { label: 'Merchant Eldric', value: 'npc_eldric.png' },
  { label: 'Silas the Broker', value: 'npc_silas.png' },
  { label: 'Alchemist Elara', value: 'npc_elara.png' },
  { label: 'Innkeeper Bram', value: 'npc_bram.png' },
  { label: 'Warlord Grok (Orc Boss)', value: 'orc_warlord.png' },
  { label: 'Goblin Raider', value: 'goblin.png' },
  { label: 'Highway Bandit', value: 'bandit.png' },
  { label: 'Restless Specter', value: 'ghost.png' },
  { label: 'Dire Timber Wolf', value: 'wolf.png' },
  { label: 'Restless Skeleton', value: 'skeleton.png' },
  { label: 'Sun-Crown Shrine', value: 'temple_sun.png' },
  { label: 'Guard / Sentinel', value: 'guard.png' },
  { label: 'Merchant', value: 'merchant.png' },
  { label: 'Alchemist', value: 'alchemist.png' },
  { label: 'Elder / Leader', value: 'elder.png' },
];

class AssetService {
  private cache: Map<string, HTMLImageElement> = new Map();
  private customBackgrounds: CustomBackgroundAsset[] = [];
  private customMapImage: string | null = null;
  private packAssetTheme: PackAssetThemeId = 'default';

  public setPackAssetTheme(theme: PackAssetThemeId): void {
    if (theme === 'gotham' || theme === 'mario') {
      this.packAssetTheme = theme;
    } else {
      this.packAssetTheme = 'default';
    }
  }

  public getPackAssetTheme(): PackAssetThemeId {
    return this.packAssetTheme;
  }

  public setCustomBackgrounds(list: CustomBackgroundAsset[] = []): void {
    this.customBackgrounds = Array.isArray(list) ? [...list] : [];
  }

  public getCustomBackgrounds(): CustomBackgroundAsset[] {
    return this.customBackgrounds;
  }

  public setCustomMapImage(imageUrl?: string | null): void {
    this.customMapImage = imageUrl && imageUrl.trim() ? imageUrl : null;
  }

  public getEnvironmentThemes(): Record<EnvironmentThemeId, EnvironmentTheme> {
    if (this.packAssetTheme === 'gotham') return GOTHAM_ENVIRONMENT_THEMES;
    if (this.packAssetTheme === 'mario') return MARIO_ENVIRONMENT_THEMES;
    return ENVIRONMENT_THEMES;
  }

  public getEnvironmentThemeList(): EnvironmentTheme[] {
    if (this.packAssetTheme === 'gotham') return GOTHAM_ENVIRONMENT_THEME_LIST;
    if (this.packAssetTheme === 'mario') return MARIO_ENVIRONMENT_THEME_LIST;
    return ENVIRONMENT_THEME_LIST;
  }

  public getBackgroundTemplates() {
    if (this.packAssetTheme === 'gotham') return GOTHAM_BACKGROUND_TEMPLATE_LIST;
    if (this.packAssetTheme === 'mario') return MARIO_BACKGROUND_TEMPLATE_LIST;
    return BACKGROUND_TEMPLATE_LIST;
  }

  public getPresetLoreDrawings() {
    if (this.packAssetTheme === 'gotham') return GOTHAM_PRESET_LORE_DRAWINGS;
    if (this.packAssetTheme === 'mario') return MARIO_PRESET_LORE_DRAWINGS;
    return PRESET_LORE_DRAWINGS;
  }

  public getPresetPortraits(): Array<{ label: string; value: string }> {
    if (this.packAssetTheme === 'gotham') return GOTHAM_PRESET_PORTRAITS;
    if (this.packAssetTheme === 'mario') return MARIO_PRESET_PORTRAITS;
    return DEFAULT_PRESET_PORTRAITS;
  }

  public preloadImage(url: string): Promise<void> {
    if (this.cache.has(url)) {
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      const img = new Image();
      img.src = url;
      img.onload = () => {
        this.cache.set(url, img);
        resolve();
      };
      img.onerror = () => {
        resolve();
      };
    });
  }

  public getAvatarUrl(filename: string = 'default.png', contextHint: string = ''): string {
    if (this.packAssetTheme === 'gotham') {
      const gothamUrl = resolveGothamAvatarUrl(filename, contextHint);
      if (gothamUrl) return gothamUrl;
    }
    if (this.packAssetTheme === 'mario') {
      const marioUrl = resolveMarioAvatarUrl(filename, contextHint);
      if (marioUrl) return marioUrl;
    }

    if (!filename) return DEFAULT_AVATAR_SVG;
    if (
      filename.startsWith('http') ||
      filename.startsWith('data:') ||
      filename.startsWith('/assets/') ||
      filename.startsWith('/src/')
    ) {
      return normalizePublicImagePath(filename);
    }
    const clean = filename.split('/').pop() || filename;
    const key = clean.includes('.') ? clean : `${clean}.png`;
    return AVATAR_MAP[key] || DEFAULT_AVATAR_SVG;
  }

  public resolveBiome(filename: string = ''): BiomeType {
    return resolveBiomeFromText(filename);
  }

  public resolveEnvironmentThemeId(
    explicitTheme?: EnvironmentThemeId | string,
    legacyRef: string = '',
    fallbackContext: string = ''
  ): EnvironmentThemeId {
    return resolveEnvironmentThemeId(explicitTheme, legacyRef, fallbackContext);
  }

  public resolveStageBackground(
    backgroundRef: string = '',
    fallbackContext: string = '',
    customList?: CustomBackgroundAsset[],
    explicitThemeId?: EnvironmentThemeId,
    themeLibrary?: Record<EnvironmentThemeId, EnvironmentTheme>
  ): ResolvedStageBackground {
    const activeThemes = themeLibrary ?? this.getEnvironmentThemes();

    if (
      (this.packAssetTheme === 'gotham' || this.packAssetTheme === 'mario') &&
      backgroundRef &&
      isLegacyTymeriaAssetPath(backgroundRef)
    ) {
      const mappedTheme = resolveLegacyTymeriaBgTheme(backgroundRef);
      return resolveStageBgPure(
        '',
        fallbackContext,
        customList ?? this.customBackgrounds,
        explicitThemeId || mappedTheme || 'castle',
        activeThemes
      );
    }

    return resolveStageBgPure(
      backgroundRef,
      fallbackContext,
      customList ?? this.customBackgrounds,
      explicitThemeId,
      activeThemes
    );
  }

  public getBackgroundStyle(
    filename: string = '',
    fallbackContext: string = '',
    explicitThemeId?: EnvironmentThemeId
  ): React.CSSProperties {
    const resolved = this.resolveStageBackground(filename, fallbackContext, undefined, explicitThemeId);
    return {
      backgroundImage: `url("${resolved.imageUrl}")`,
      backgroundSize: 'cover',
      backgroundPosition: 'center 50%',
      backgroundRepeat: 'no-repeat',
    };
  }

  public getBackgroundUrl(
    filename: string = '',
    fallbackContext: string = '',
    explicitThemeId?: EnvironmentThemeId
  ): string {
    return this.resolveStageBackground(filename, fallbackContext, undefined, explicitThemeId).imageUrl;
  }

  public getWorldMapUrlForPack(
    manifest?: Partial<Pick<StoryPackManifest, 'id' | 'name' | 'tags'>> | null,
    customMapImage?: string | null
  ): string {
    const theme = resolvePackAssetTheme(manifest);
    const trimmedCustom = customMapImage && customMapImage.trim() ? customMapImage.trim() : null;
    if (theme === 'gotham') {
      if (trimmedCustom && !isLegacyTymeriaAssetPath(trimmedCustom)) {
        return normalizePublicImagePath(trimmedCustom);
      }
      return GOTHAM_GENERATED_ASSETS.skylineBackdrop;
    }
    if (theme === 'mario') {
      if (trimmedCustom && !isLegacyTymeriaAssetPath(trimmedCustom)) {
        return normalizePublicImagePath(trimmedCustom);
      }
      return MARIO_GENERATED_ASSETS.kingdomBackdrop;
    }
    return trimmedCustom
      ? normalizePublicImagePath(trimmedCustom)
      : GENERATED_ASSETS.realmBackdrop;
  }

  public getWorldMapUrl(): string {
    if (this.packAssetTheme === 'gotham') {
      if (this.customMapImage && !isLegacyTymeriaAssetPath(this.customMapImage)) {
        return normalizePublicImagePath(this.customMapImage);
      }
      return GOTHAM_GENERATED_ASSETS.skylineBackdrop;
    }
    if (this.packAssetTheme === 'mario') {
      if (this.customMapImage && !isLegacyTymeriaAssetPath(this.customMapImage)) {
        return normalizePublicImagePath(this.customMapImage);
      }
      return MARIO_GENERATED_ASSETS.kingdomBackdrop;
    }
    return this.customMapImage ? normalizePublicImagePath(this.customMapImage) : GENERATED_ASSETS.realmBackdrop;
  }

  /**
   * Resolves the dedicated top-down cartographic map artwork for the interactive WorldMap canvas.
   * Keeps pack cover backdrops (getWorldMapUrl) intact while rendering bespoke overworld maps for Gotham and Mario.
   */
  public getCartographicMapUrlForPack(
    manifest?: Partial<Pick<StoryPackManifest, 'id' | 'name' | 'tags'>> | null,
    customMapImage?: string | null
  ): string {
    const theme = resolvePackAssetTheme(manifest);
    const trimmedCustom = customMapImage && customMapImage.trim() ? customMapImage.trim() : null;
    if (theme === 'gotham') {
      if (trimmedCustom && !isLegacyTymeriaAssetPath(trimmedCustom)) {
        return normalizePublicImagePath(trimmedCustom);
      }
      return GOTHAM_GENERATED_ASSETS.worldMap;
    }
    if (theme === 'mario') {
      if (trimmedCustom && !isLegacyTymeriaAssetPath(trimmedCustom)) {
        return normalizePublicImagePath(trimmedCustom);
      }
      return MARIO_GENERATED_ASSETS.worldMap;
    }
    return this.getWorldMapUrlForPack(manifest, customMapImage);
  }

  public getCartographicMapUrl(): string {
    if (this.packAssetTheme === 'gotham') {
      if (this.customMapImage && !isLegacyTymeriaAssetPath(this.customMapImage)) {
        return normalizePublicImagePath(this.customMapImage);
      }
      return GOTHAM_GENERATED_ASSETS.worldMap;
    }
    if (this.packAssetTheme === 'mario') {
      if (this.customMapImage && !isLegacyTymeriaAssetPath(this.customMapImage)) {
        return normalizePublicImagePath(this.customMapImage);
      }
      return MARIO_GENERATED_ASSETS.worldMap;
    }
    return this.getWorldMapUrl();
  }

  public getItemUrl(filename: string): string {
    if (this.packAssetTheme === 'gotham') {
      if (!filename) return GOTHAM_DEFAULT_ITEM_SVG;
      if (
        (filename.startsWith('data:') ||
          filename.startsWith('/assets/') ||
          filename.startsWith('/src/')) &&
        !isLegacyTymeriaAssetPath(filename)
      ) {
        return normalizePublicImagePath(filename);
      }
      const key = filename.replace(/\.png$/i, '');
      return GOTHAM_ITEM_SVG_MAP[key] || GOTHAM_DEFAULT_ITEM_SVG;
    }

    if (this.packAssetTheme === 'mario') {
      if (!filename) return MARIO_DEFAULT_ITEM_SVG;
      if (
        (filename.startsWith('data:') ||
          filename.startsWith('/assets/') ||
          filename.startsWith('/src/')) &&
        !isLegacyTymeriaAssetPath(filename)
      ) {
        return normalizePublicImagePath(filename);
      }
      const key = filename.replace(/\.png$/i, '');
      return MARIO_ITEM_SVG_MAP[key] || MARIO_DEFAULT_ITEM_SVG;
    }

    if (!filename) return DEFAULT_ITEM_SVG;
    if (filename.startsWith('data:') || filename.startsWith('/assets/') || filename.startsWith('/src/')) {
      return normalizePublicImagePath(filename);
    }
    const key = filename.replace(/\.png$/i, '');
    return ITEM_SVG_MAP[key] || DEFAULT_ITEM_SVG;
  }

  public getLoreImageUrl(ref?: string): string | null {
    if (!ref || !ref.trim()) return null;
    if (this.packAssetTheme === 'gotham' && isLegacyTymeriaAssetPath(ref)) {
      return ref.toLowerCase().includes('shrine')
        ? GOTHAM_GENERATED_ASSETS.asylumAlleyBg
        : GOTHAM_GENERATED_ASSETS.skylineBackdrop;
    }
    if (this.packAssetTheme === 'mario' && isLegacyTymeriaAssetPath(ref)) {
      return ref.toLowerCase().includes('shrine')
        ? MARIO_GENERATED_ASSETS.lavaFortressBg
        : MARIO_GENERATED_ASSETS.kingdomBackdrop;
    }
    if (ref.startsWith('data:') || ref.startsWith('http') || ref.startsWith('/assets/') || ref.startsWith('/src/')) {
      return normalizePublicImagePath(ref);
    }
    const preset = this.getPresetLoreDrawings().find((p) => p.id === ref);
    if (preset) return preset.url;
    return this.getItemUrl(ref);
  }
}

export const assetService = new AssetService();
