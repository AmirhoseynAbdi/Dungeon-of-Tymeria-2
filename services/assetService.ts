import React from 'react';
import {
  CustomBackgroundAsset,
  EnvironmentTheme,
  EnvironmentThemeId,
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

export type { BiomeType } from '../static/backgroundData';
export {
  BACKGROUND_TEMPLATES,
  BACKGROUND_TEMPLATE_LIST,
  ENVIRONMENT_THEMES,
  ENVIRONMENT_THEME_LIST,
} from '../static/backgroundData';
export type { ResolvedStageBackground } from './backgroundService';

const svgDataUri = (svgContent: string): string =>
  `data:image/svg+xml;utf8,${encodeURIComponent(svgContent.trim())}`;

// Generated high-resolution portraits & 6 standalone unstretched biome backgrounds
export const GENERATED_ASSETS = {
  valerius: '/src/assets/images/hero_valerius_1794148425630.jpg',
  heroVanguard: '/src/assets/images/hero_vanguard_knight_1795369992343.jpg',
  heroRogue: '/src/assets/images/hero_shadow_rogue_1795369969816.jpg',
  heroMage: '/src/assets/images/hero_arcane_mage_1795369975125.jpg',
  heroWarden: '/src/assets/images/hero_warden_druid_1795369972620.jpg',
  eldric: '/src/assets/images/npc_merchant_eldric_1794148427359.jpg',
  elara: '/src/assets/images/npc_alchemist_elara_1794148428531.jpg',
  goblinRaider: '/src/assets/images/mob_goblin_raider_1794148430244.jpg',
  banditCutthroat: '/src/assets/images/mob_bandit_cutthroat_1794150599244.jpg',
  direWolf: '/src/assets/images/mob_dire_wolf_1794150598836.jpg',
  sunShrine: '/src/assets/images/landmark_sun_shrine_1794150601312.jpg',
  realmBackdrop: '/src/assets/images/bg_dark_fantasy_realm_1794148431105.jpg',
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
  symbolPath: string,
  title: string
): string =>
  svgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 280" width="240" height="280">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${bgTop}" />
      <stop offset="100%" stop-color="${bgBottom}" />
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="42%" r="45%">
      <stop offset="0%" stop-color="${accent}" stop-opacity="0.4" />
      <stop offset="100%" stop-color="${accent}" stop-opacity="0" />
    </radialGradient>
  </defs>
  <rect width="240" height="280" rx="20" fill="url(#bg)" />
  <circle cx="120" cy="118" r="88" fill="url(#glow)" />
  <rect x="10" y="10" width="220" height="260" rx="14" fill="none" stroke="${accent}" stroke-opacity="0.35" stroke-width="2" />
  <g transform="translate(60, 48) scale(5)" fill="none" stroke="${accent}" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    ${symbolPath}
  </g>
  <rect x="28" y="218" width="184" height="30" rx="8" fill="#0c0a09" fill-opacity="0.72" stroke="${accent}" stroke-opacity="0.4" />
  <text x="120" y="238" text-anchor="middle" fill="#f5f5f4" font-family="Georgia, serif" font-weight="bold" font-size="13" letter-spacing="1.5">${title}</text>
</svg>`);

const makeItemSvg = (bg: string, accent: string, path: string): string =>
  svgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <defs>
    <radialGradient id="ig" cx="50%" cy="45%" r="50%">
      <stop offset="0%" stop-color="${accent}" stop-opacity="0.32" />
      <stop offset="100%" stop-color="${bg}" stop-opacity="0.95" />
    </radialGradient>
  </defs>
  <rect x="4" y="4" width="56" height="56" rx="12" fill="url(#ig)" stroke="${accent}" stroke-opacity="0.6" stroke-width="2" />
  <g transform="translate(14, 14) scale(1.5)" fill="none" stroke="${accent}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    ${path}
  </g>
</svg>`);

const AVATAR_MAP: Record<string, string> = {
  'valerius.png': GENERATED_ASSETS.valerius,
  'hero_vanguard.png': GENERATED_ASSETS.heroVanguard,
  'hero_rogue.png': GENERATED_ASSETS.heroRogue,
  'hero_mage.png': GENERATED_ASSETS.heroMage,
  'hero_warden.png': GENERATED_ASSETS.heroWarden,
  'npc_eldric.png': GENERATED_ASSETS.eldric,
  'npc_silas.png': GENERATED_ASSETS.eldric,
  'npc_elara.png': GENERATED_ASSETS.elara,
  'goblin.png': GENERATED_ASSETS.goblinRaider,
  'orc.png': GENERATED_ASSETS.goblinRaider,
  'orc_chief.png': GENERATED_ASSETS.goblinRaider,
  'orc_warlord.png': GENERATED_ASSETS.goblinRaider,
  'npc_gorim.png': GENERATED_ASSETS.valerius,
  'king_alaric.png': GENERATED_ASSETS.valerius,
  'wolf.png': GENERATED_ASSETS.direWolf,
  'bandit.png': GENERATED_ASSETS.banditCutthroat,
  'ghost.png': GENERATED_ASSETS.elara,
  'necromancer.png': GENERATED_ASSETS.elara,
  'crawler.png': GENERATED_ASSETS.direWolf,
  'horror.png': GENERATED_ASSETS.goblinRaider,
  'temple_sun.png': GENERATED_ASSETS.sunShrine,
  'mine_entrance.png': GENERATED_ASSETS.sunShrine,
  'farm_barn.png': GENERATED_ASSETS.sunShrine,
  'woodcutting.png': GENERATED_ASSETS.sunShrine,
  'fishing.png': GENERATED_ASSETS.sunShrine,
  'tower_magic.png': GENERATED_ASSETS.sunShrine,
  'crest_ironhold.png': GENERATED_ASSETS.sunShrine,
  'crest_alerion.png': GENERATED_ASSETS.sunShrine,
  'crest_eldoria.png': GENERATED_ASSETS.sunShrine,
  'elder.png': GENERATED_ASSETS.eldric,
  'merchant.png': GENERATED_ASSETS.eldric,
  'guard.png': GENERATED_ASSETS.valerius,
  'alchemist.png': GENERATED_ASSETS.elara,
  'skeleton.png': GENERATED_ASSETS.banditCutthroat,
  'dragon.png': GENERATED_ASSETS.direWolf,
};

const ITEM_SVG_MAP: Record<string, string> = {
  sword: makeItemSvg('#1c1917', '#e7e5e4', '<path d="M14.5 17.5L3 6V3h3l11.5 11.5"/><path d="M13 19l6-6"/><path d="M16 16l4 4"/><path d="M19 21l2-2"/>'),
  sword_great: makeItemSvg('#292524', '#fbbf24', '<path d="M14.5 17.5L3 6V3h3l11.5 11.5"/><path d="M12 20l8-8"/><path d="M16 16l5 5"/>'),
  hammer: makeItemSvg('#27272a', '#f97316', '<path d="M15 12l-8.5 8.5c-.83.83-2.17.83-3 0 0 0 0 0 0 0a2.12 2.12 0 0 1 0-3L12 9"/><path d="M17.64 15L22 10.64"/><path d="M20.91 11.7l-1.25-1.25c-.6-.6-.93-1.4-.93-2.25v-.86L16.01 4.6a5.56 5.56 0 0 0-3.94-1.64H9l.92.82A6.18 6.18 0 0 1 12 8.4v1.56l2 2h2.47l2.26 1.91"/>'),
  bow: makeItemSvg('#1c1917', '#a3e635', '<path d="M4 20C14 20 20 14 20 4"/><line x1="4" y1="20" x2="20" y2="4"/><line x1="7" y1="7" x2="17" y2="17"/>'),
  dagger: makeItemSvg('#18181b', '#38bdf8', '<path d="M4 4l10 10"/><path d="M12 16l6-6"/><path d="M15 15l5 5"/>'),
  armor_leather: makeItemSvg('#451a03', '#d97706', '<path d="M20.38 3.46L16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"/>'),
  shield: makeItemSvg('#1e293b', '#eab308', '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>'),
  potion_red: makeItemSvg('#450a0a', '#f87171', '<path d="M10 2v6L5 18a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-10V2"/><line x1="8.5" y1="2" x2="15.5" y2="2"/>'),
  potion_red_small: makeItemSvg('#450a0a', '#fca5a5', '<path d="M10 2v6L5 18a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-10V2"/><line x1="8.5" y1="2" x2="15.5" y2="2"/>'),
  potion_red_large: makeItemSvg('#450a0a', '#ef4444', '<path d="M10 2v6L5 18a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-10V2"/><line x1="8.5" y1="2" x2="15.5" y2="2"/>'),
  potion_red_epic: makeItemSvg('#450a0a', '#fbbf24', '<path d="M10 2v6L5 18a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-10V2"/><line x1="8.5" y1="2" x2="15.5" y2="2"/>'),
  potion_blue: makeItemSvg('#172554', '#60a5fa', '<path d="M10 2v6L5 18a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-10V2"/><line x1="8.5" y1="2" x2="15.5" y2="2"/>'),
  potion_blue_small: makeItemSvg('#172554', '#93c5fd', '<path d="M10 2v6L5 18a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-10V2"/><line x1="8.5" y1="2" x2="15.5" y2="2"/>'),
  potion_blue_large: makeItemSvg('#172554', '#3b82f6', '<path d="M10 2v6L5 18a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-10V2"/><line x1="8.5" y1="2" x2="15.5" y2="2"/>'),
  herb_red: makeItemSvg('#14532d', '#f87171', '<path d="M12 22v-9"/><path d="M7 12c-3 0-5-3-5-6 3 0 6 2 6 5"/><path d="M17 12c3 0 5-3 5-6-3 0-6 2-6 5"/><circle cx="12" cy="7" r="3"/>'),
  herb_blue: makeItemSvg('#0f172a', '#38bdf8', '<path d="M12 22v-9"/><path d="M7 12c-3 0-5-3-5-6 3 0 6 2 6 5"/><path d="M17 12c3 0 5-3 5-6-3 0-6 2-6 5"/><circle cx="12" cy="7" r="3"/>'),
  ingot_iron: makeItemSvg('#27272a', '#d4d4d8', '<polygon points="4 16 8 9 16 9 20 16 4 16"/>'),
  grain: makeItemSvg('#422006', '#facc15', '<path d="M12 2v20"/><path d="M8 6l4 4 4-4"/><path d="M8 12l4 4 4-4"/>'),
  ale: makeItemSvg('#451a03', '#fbbf24', '<rect x="5" y="7" width="11" height="14" rx="2"/><path d="M16 9h3a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-3"/>'),
  log_wood: makeItemSvg('#2e1a0e', '#c2834b', '<rect x="3" y="8" width="18" height="8" rx="3"/><ellipse cx="6" cy="12" rx="1.5" ry="3.5"/><path d="M10 11h8"/>'),
  fish: makeItemSvg('#0c2231', '#67e8f9', '<path d="M6.5 12s3.5-5 8-5c2.5 0 4.5 2 6.5 5-2 3-4 5-6.5 5-4.5 0-8-5-8-5z"/><path d="M6.5 12L3 9v6l3.5-3z"/><circle cx="16" cy="11" r="1"/>'),
  notebook: makeItemSvg('#291d12', '#e2b86b', '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><line x1="9" y1="7" x2="16" y2="7"/><line x1="9" y1="11" x2="15" y2="11"/>'),
  chronicle: makeItemSvg('#1f162b', '#c084fc', '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>'),
  book_evil: makeItemSvg('#2a0a18', '#f43f5e', '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><circle cx="12" cy="10" r="3"/>'),
};

export const LORE_DRAWING_REALM_SKETCH = svgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 240" width="480" height="240">
  <defs>
    <linearGradient id="parch" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#271f16" />
      <stop offset="50%" stop-color="#1e1710" />
      <stop offset="100%" stop-color="#15100b" />
    </linearGradient>
  </defs>
  <rect width="480" height="240" rx="14" fill="url(#parch)" stroke="#d9b664" stroke-opacity="0.45" stroke-width="2"/>
  <rect x="10" y="10" width="460" height="220" rx="10" fill="none" stroke="#d9b664" stroke-opacity="0.2" stroke-dasharray="4 4"/>
  <!-- Mountain Range Sketch -->
  <path d="M40 175 L95 85 L145 175 Z" fill="#2c2218" stroke="#d9b664" stroke-width="1.8" stroke-opacity="0.75"/>
  <path d="M115 175 L180 62 L245 175 Z" fill="#33271b" stroke="#d9b664" stroke-width="2" stroke-opacity="0.85"/>
  <path d="M210 175 L265 95 L320 175 Z" fill="#2c2218" stroke="#d9b664" stroke-width="1.8" stroke-opacity="0.7"/>
  <!-- Sun / Compass Rose -->
  <circle cx="385" cy="78" r="28" fill="none" stroke="#d9b664" stroke-width="1.6" stroke-opacity="0.8"/>
  <circle cx="385" cy="78" r="6" fill="#d9b664" fill-opacity="0.7"/>
  <path d="M385 40 L385 116 M347 78 L423 78 M360 53 L410 103 M410 53 L360 103" stroke="#d9b664" stroke-width="1.2" stroke-opacity="0.6"/>
  <!-- Wayfarer Trail -->
  <path d="M55 195 Q165 155 255 188 T435 168" fill="none" stroke="#e7cfa0" stroke-width="2.2" stroke-dasharray="6 5"/>
  <circle cx="180" cy="62" r="4" fill="#ef4444"/>
  <text x="180" y="48" text-anchor="middle" fill="#f3efe7" font-family="Georgia, serif" font-size="11" letter-spacing="1.5">OBSIDIAN GATE</text>
  <text x="240" y="218" text-anchor="middle" fill="#d9b664" font-family="Georgia, serif" font-style="italic" font-size="12" letter-spacing="1">Cartographer's Charcoal Sketch — Northern March</text>
</svg>`);

export const LORE_DRAWING_SUN_SEAL = svgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 240" width="480" height="240">
  <rect width="480" height="240" rx="14" fill="#17131d" stroke="#c084fc" stroke-opacity="0.45" stroke-width="2"/>
  <circle cx="240" cy="112" r="68" fill="none" stroke="#d9b664" stroke-width="2" stroke-opacity="0.8"/>
  <circle cx="240" cy="112" r="52" fill="none" stroke="#c084fc" stroke-width="1.5" stroke-dasharray="5 4" stroke-opacity="0.75"/>
  <polygon points="240,52 256,94 300,94 264,120 278,162 240,136 202,162 216,120 180,94 224,94" fill="#d9b664" fill-opacity="0.18" stroke="#d9b664" stroke-width="1.8"/>
  <text x="240" y="212" text-anchor="middle" fill="#e9d5ff" font-family="Georgia, serif" font-size="12" letter-spacing="2">ROYAL SIGIL OF THE SUN-CROWN</text>
</svg>`);

export const PRESET_LORE_DRAWINGS = [
  { id: 'realm_sketch', label: 'Northern March Map Sketch', url: LORE_DRAWING_REALM_SKETCH },
  { id: 'sun_seal', label: 'Sun-Crown Astral Seal', url: LORE_DRAWING_SUN_SEAL },
  { id: 'sun_shrine', label: 'Shrine of the Sun Illustration', url: GENERATED_ASSETS.sunShrine },
  { id: 'realm_vista', label: 'Dark Fantasy Realm Painting', url: GENERATED_ASSETS.realmBackdrop },
];

const DEFAULT_ITEM_SVG = makeItemSvg(
  '#1c1917',
  '#dbbc7f',
  '<polygon points="12 2 15 9 22 9 16.5 14 18.5 21 12 17 5.5 21 7.5 14 2 9 9 9 12 2"/>'
);

const DEFAULT_AVATAR_SVG = makePortraitSvg(
  '#1c1917',
  '#0c0a09',
  '#dbbc7f',
  '<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v2"/>',
  'ADVENTURER'
);

class AssetService {
  private cache: Map<string, HTMLImageElement> = new Map();
  private customBackgrounds: CustomBackgroundAsset[] = [];
  private customMapImage: string | null = null;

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
    return ENVIRONMENT_THEMES;
  }

  public getEnvironmentThemeList(): EnvironmentTheme[] {
    return ENVIRONMENT_THEME_LIST;
  }

  public getBackgroundTemplates() {
    return BACKGROUND_TEMPLATE_LIST;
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

  public getAvatarUrl(filename: string = 'default.png'): string {
    if (!filename) return DEFAULT_AVATAR_SVG;
    if (filename.startsWith('http') || filename.startsWith('data:') || filename.startsWith('/src/')) {
      return filename;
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
    return resolveStageBgPure(
      backgroundRef,
      fallbackContext,
      customList ?? this.customBackgrounds,
      explicitThemeId,
      themeLibrary ?? ENVIRONMENT_THEMES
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

  public getWorldMapUrl(): string {
    return this.customMapImage || GENERATED_ASSETS.realmBackdrop;
  }

  public getItemUrl(filename: string): string {
    if (!filename) return DEFAULT_ITEM_SVG;
    if (filename.startsWith('data:') || filename.startsWith('/src/')) return filename;
    const key = filename.replace(/\.png$/i, '');
    return ITEM_SVG_MAP[key] || DEFAULT_ITEM_SVG;
  }

  public getLoreImageUrl(ref?: string): string | null {
    if (!ref || !ref.trim()) return null;
    if (ref.startsWith('data:') || ref.startsWith('http') || ref.startsWith('/src/')) {
      return ref;
    }
    const preset = PRESET_LORE_DRAWINGS.find((p) => p.id === ref);
    if (preset) return preset.url;
    return this.getItemUrl(ref);
  }
}

export const assetService = new AssetService();
