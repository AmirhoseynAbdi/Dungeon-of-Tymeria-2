import { EnvironmentTheme, EnvironmentThemeId, StoryPackManifest } from '../types';
import { BackgroundTemplate, BiomeType } from '../static/backgroundData';

export type PackAssetThemeId = 'default' | 'gotham' | 'mario';

const svgDataUri = (svgContent: string): string =>
  `data:image/svg+xml;utf8,${encodeURIComponent(svgContent.trim())}`;

/**
 * Pure detector: resolves pack-scoped bespoke visual asset themes strictly by
 * matching pack id, name, or tags — leaving Chronicles of Tymeria and all other
 * story packs completely untouched ('default').
 */
export function resolvePackAssetTheme(
  manifest?: Partial<Pick<StoryPackManifest, 'id' | 'name' | 'tags'>> | null
): PackAssetThemeId {
  if (!manifest) return 'default';
  const haystack = [
    manifest.id || '',
    manifest.name || '',
    ...(Array.isArray(manifest.tags) ? manifest.tags : []),
  ]
    .join(' ')
    .toLowerCase();

  if (
    haystack.includes('gotham') ||
    haystack.includes('nocturne of shadows') ||
    haystack.includes('nocturne_of_shadows') ||
    haystack.includes('nocturne-of-shadows') ||
    /\bbatman\b/i.test(haystack)
  ) {
    return 'gotham';
  }

  if (
    haystack.includes('super mario') ||
    haystack.includes('super_mario') ||
    haystack.includes('super-mario') ||
    haystack.includes('mushroom kingdom') ||
    haystack.includes('mushroom_kingdom') ||
    haystack.includes('mushroom-kingdom') ||
    /\b(mario|toadstool|bowser|koopa|peach'?s\s+castle)\b/i.test(haystack)
  ) {
    return 'mario';
  }

  return 'default';
}

// Bespoke 16-bit dark-noir Batman / Gotham transparent character cutouts + district backdrops under /public/assets/gotham/
export const GOTHAM_GENERATED_ASSETS = {
  // Transparent no-background character portraits (layer cleanly over district & Batcave stages)
  vigilante: '/assets/gotham/npc_batman.png',
  detective: '/assets/gotham/npc_gordon.png',
  alfred: '/assets/gotham/npc_alfred.png',
  lucius: '/assets/gotham/npc_lucius.png',
  oracle: '/assets/gotham/npc_oracle.png',
  catwoman: '/assets/gotham/npc_catwoman.png',
  montoya: '/assets/gotham/npc_montoya.png',
  twoface: '/assets/gotham/npc_twoface.png',
  penguin: '/assets/gotham/npc_penguin.png',
  joker: '/assets/gotham/npc_joker.png',
  scarecrow: '/assets/gotham/npc_scarecrow.png',
  bane: '/assets/gotham/npc_bane.png',
  villain: '/assets/gotham/npc_joker.png',
  // Full-bleed Gotham environment backdrops & cartographic overworld map
  skylineBackdrop: '/assets/gotham/skyline_backdrop.jpg',
  asylumAlleyBg: '/assets/gotham/asylum_alley_bg.jpg',
  worldMap: '/assets/gotham/world_map.jpg',
} as const;

export const GOTHAM_PRESET_PORTRAITS: Array<{ label: string; value: string }> = [
  { label: 'Dark Knight / Batman', value: 'batman.png' },
  { label: 'Commissioner Jim Gordon', value: 'gordon.png' },
  { label: 'Alfred Pennyworth (Butler / Hologram)', value: 'alfred.png' },
  { label: 'Lucius Fox (WayneTech)', value: 'lucius.png' },
  { label: 'Oracle (Barbara Gordon)', value: 'oracle.png' },
  { label: 'Catwoman (Selina Kyle)', value: 'catwoman.png' },
  { label: 'Captain Renee Montoya (GCPD)', value: 'gcpd.png' },
  { label: 'Two-Face (Harvey Dent)', value: 'twoface.png' },
  { label: 'The Penguin (Oswald Cobblepot)', value: 'penguin.png' },
  { label: 'The Joker', value: 'joker.png' },
  { label: 'Scarecrow (Dr. Jonathan Crane)', value: 'scarecrow.png' },
  { label: 'Bane (Arkham Warlord)', value: 'bane.png' },
  { label: 'Arkham Gates / Crime Alley', value: 'arkham.png' },
  { label: 'Gotham Skyline / Signal', value: 'gotham_skyline.png' },
];

// Maps standard engine avatar tokens + Gotham-specific filenames to individual no-background Gotham portraits
export const GOTHAM_AVATAR_MAP: Record<string, string> = {
  // Heroes & Vigilantes
  'valerius.png': GOTHAM_GENERATED_ASSETS.vigilante,
  'hero_vanguard.png': GOTHAM_GENERATED_ASSETS.vigilante,
  'hero_rogue.png': GOTHAM_GENERATED_ASSETS.catwoman,
  'hero_warden.png': GOTHAM_GENERATED_ASSETS.montoya,
  'batman.png': GOTHAM_GENERATED_ASSETS.vigilante,
  'bruce.png': GOTHAM_GENERATED_ASSETS.vigilante,
  'vigilante.png': GOTHAM_GENERATED_ASSETS.vigilante,
  'nightwing.png': GOTHAM_GENERATED_ASSETS.vigilante,
  'robin.png': GOTHAM_GENERATED_ASSETS.vigilante,
  'dark_knight.png': GOTHAM_GENERATED_ASSETS.vigilante,

  // GCPD, Detectives, Mentors & WayneTech Allies
  'npc_eldric.png': GOTHAM_GENERATED_ASSETS.lucius,
  'npc_silas.png': GOTHAM_GENERATED_ASSETS.detective,
  'npc_bram.png': GOTHAM_GENERATED_ASSETS.alfred,
  'bram.png': GOTHAM_GENERATED_ASSETS.alfred,
  'npc_gorim.png': GOTHAM_GENERATED_ASSETS.montoya,
  'king_alaric.png': GOTHAM_GENERATED_ASSETS.detective,
  'elder.png': GOTHAM_GENERATED_ASSETS.alfred,
  'merchant.png': GOTHAM_GENERATED_ASSETS.lucius,
  'guard.png': GOTHAM_GENERATED_ASSETS.montoya,
  'gordon.png': GOTHAM_GENERATED_ASSETS.detective,
  'alfred.png': GOTHAM_GENERATED_ASSETS.alfred,
  'pennyworth.png': GOTHAM_GENERATED_ASSETS.alfred,
  'lucius.png': GOTHAM_GENERATED_ASSETS.lucius,
  'fox.png': GOTHAM_GENERATED_ASSETS.lucius,
  'detective.png': GOTHAM_GENERATED_ASSETS.detective,
  'gcpd.png': GOTHAM_GENERATED_ASSETS.montoya,
  'montoya.png': GOTHAM_GENERATED_ASSETS.montoya,

  // Tech Specialists, Informants & Cat-Burglar Allies
  'npc_elara.png': GOTHAM_GENERATED_ASSETS.oracle,
  'hero_mage.png': GOTHAM_GENERATED_ASSETS.oracle,
  'alchemist.png': GOTHAM_GENERATED_ASSETS.oracle,
  'ghost.png': GOTHAM_GENERATED_ASSETS.oracle,
  'oracle.png': GOTHAM_GENERATED_ASSETS.oracle,
  'barbara.png': GOTHAM_GENERATED_ASSETS.oracle,
  'catwoman.png': GOTHAM_GENERATED_ASSETS.catwoman,
  'selina.png': GOTHAM_GENERATED_ASSETS.catwoman,
  'batgirl.png': GOTHAM_GENERATED_ASSETS.oracle,
  'huntress.png': GOTHAM_GENERATED_ASSETS.catwoman,

  // Gotham Rogues, Crime Lords, Street Enforcers & Arkham Bosses
  'bandit.png': GOTHAM_GENERATED_ASSETS.twoface,
  'goblin.png': GOTHAM_GENERATED_ASSETS.joker,
  'orc.png': GOTHAM_GENERATED_ASSETS.bane,
  'orc_chief.png': GOTHAM_GENERATED_ASSETS.bane,
  'orc_warlord.png': GOTHAM_GENERATED_ASSETS.bane,
  'wolf.png': GOTHAM_GENERATED_ASSETS.scarecrow,
  'skeleton.png': GOTHAM_GENERATED_ASSETS.scarecrow,
  'necromancer.png': GOTHAM_GENERATED_ASSETS.scarecrow,
  'crawler.png': GOTHAM_GENERATED_ASSETS.scarecrow,
  'horror.png': GOTHAM_GENERATED_ASSETS.scarecrow,
  'dragon.png': GOTHAM_GENERATED_ASSETS.bane,
  'rogue.png': GOTHAM_GENERATED_ASSETS.joker,
  'joker.png': GOTHAM_GENERATED_ASSETS.joker,
  'riddler.png': GOTHAM_GENERATED_ASSETS.joker,
  'penguin.png': GOTHAM_GENERATED_ASSETS.penguin,
  'cobblepot.png': GOTHAM_GENERATED_ASSETS.penguin,
  'scarecrow.png': GOTHAM_GENERATED_ASSETS.scarecrow,
  'crane.png': GOTHAM_GENERATED_ASSETS.scarecrow,
  'bane.png': GOTHAM_GENERATED_ASSETS.bane,
  'twoface.png': GOTHAM_GENERATED_ASSETS.twoface,
  'two_face.png': GOTHAM_GENERATED_ASSETS.twoface,
  'harvey.png': GOTHAM_GENERATED_ASSETS.twoface,
  'dent.png': GOTHAM_GENERATED_ASSETS.twoface,
  'freeze.png': GOTHAM_GENERATED_ASSETS.scarecrow,
  'ivy.png': GOTHAM_GENERATED_ASSETS.catwoman,
  'harley.png': GOTHAM_GENERATED_ASSETS.joker,
  'falcone.png': GOTHAM_GENERATED_ASSETS.penguin,
  'talon.png': GOTHAM_GENERATED_ASSETS.bane,
  'thug.png': GOTHAM_GENERATED_ASSETS.bane,

  // Landmarks, Stations & Gotham Facilities
  'temple_sun.png': GOTHAM_GENERATED_ASSETS.asylumAlleyBg,
  'mine_entrance.png': GOTHAM_GENERATED_ASSETS.asylumAlleyBg,
  'farm_barn.png': GOTHAM_GENERATED_ASSETS.asylumAlleyBg,
  'woodcutting.png': GOTHAM_GENERATED_ASSETS.asylumAlleyBg,
  'fishing.png': GOTHAM_GENERATED_ASSETS.asylumAlleyBg,
  'tower_magic.png': GOTHAM_GENERATED_ASSETS.skylineBackdrop,
  'crest_ironhold.png': GOTHAM_GENERATED_ASSETS.skylineBackdrop,
  'crest_alerion.png': GOTHAM_GENERATED_ASSETS.skylineBackdrop,
  'crest_eldoria.png': GOTHAM_GENERATED_ASSETS.skylineBackdrop,
  'arkham.png': GOTHAM_GENERATED_ASSETS.asylumAlleyBg,
  'crime_alley.png': GOTHAM_GENERATED_ASSETS.asylumAlleyBg,
  'gotham_skyline.png': GOTHAM_GENERATED_ASSETS.skylineBackdrop,
  'wayne_tower.png': GOTHAM_GENERATED_ASSETS.skylineBackdrop,
  'batcave.png': GOTHAM_GENERATED_ASSETS.asylumAlleyBg,
};

// Remaps built-in Tymeria /assets/images/lowres_*.png portrait paths when viewed inside Gotham
const LEGACY_TYMERIA_PORTRAIT_TO_GOTHAM: Record<string, string> = {
  lowres_hero_spellblade: GOTHAM_GENERATED_ASSETS.vigilante,
  lowres_hero_knight: GOTHAM_GENERATED_ASSETS.vigilante,
  lowres_hero_rogue: GOTHAM_GENERATED_ASSETS.catwoman,
  lowres_hero_warden: GOTHAM_GENERATED_ASSETS.montoya,
  lowres_hero_mage: GOTHAM_GENERATED_ASSETS.oracle,
  lowres_npc_alaric: GOTHAM_GENERATED_ASSETS.detective,
  lowres_npc_gorim: GOTHAM_GENERATED_ASSETS.montoya,
  lowres_npc_eldric: GOTHAM_GENERATED_ASSETS.lucius,
  lowres_npc_silas: GOTHAM_GENERATED_ASSETS.penguin,
  lowres_npc_elara: GOTHAM_GENERATED_ASSETS.oracle,
  lowres_npc_bram: GOTHAM_GENERATED_ASSETS.alfred,
  lowres_mob_warlord: GOTHAM_GENERATED_ASSETS.bane,
  lowres_mob_goblin: GOTHAM_GENERATED_ASSETS.joker,
  lowres_mob_bandit: GOTHAM_GENERATED_ASSETS.twoface,
  lowres_mob_specter: GOTHAM_GENERATED_ASSETS.scarecrow,
  lowres_mob_wolf: GOTHAM_GENERATED_ASSETS.scarecrow,
  lowres_mob_skeleton: GOTHAM_GENERATED_ASSETS.scarecrow,
  lowres_landmark_shrine: GOTHAM_GENERATED_ASSETS.asylumAlleyBg,
  lowres_bg_realm: GOTHAM_GENERATED_ASSETS.skylineBackdrop,
};

const LEGACY_TYMERIA_BG_TO_THEME: Record<string, EnvironmentThemeId> = {
  lowres_bg_realm: 'castle',
  lowres_bg_forest: 'forest',
  lowres_bg_dungeon: 'dungeon',
  lowres_bg_desert: 'desert',
  lowres_bg_mountain: 'mountain',
  lowres_bg_swamp: 'swamp',
  lowres_bg_tundra: 'tundra',
};

export function isLegacyTymeriaAssetPath(ref: string = ''): boolean {
  const lower = ref.trim().toLowerCase();
  return (
    lower.includes('/assets/images/lowres_') ||
    lower.includes('/src/assets/images/lowres_')
  );
}

export function resolveLegacyTymeriaBgTheme(ref: string = ''): EnvironmentThemeId | null {
  const lower = ref.trim().toLowerCase();
  for (const [token, themeId] of Object.entries(LEGACY_TYMERIA_BG_TO_THEME)) {
    if (lower.includes(token)) return themeId;
  }
  return null;
}

/**
 * Resolves a portrait reference (and optional character name/role hint) to a no-background Gotham noir sprite.
 * Returns null if the ref is an explicit custom upload (data: URI, remote URL, or custom /assets/gotham path)
 * so custom author uploads are never overwritten.
 */
export function resolveGothamAvatarUrl(filename: string = '', contextHint: string = ''): string | null {
  const trimmed = (filename || '').trim();
  const lower = trimmed.toLowerCase();

  // Auto-upgrade legacy boxed Gotham character JPGs to the new transparent PNG cutouts
  if (lower === '/assets/gotham/hero_vigilante.jpg') return GOTHAM_GENERATED_ASSETS.vigilante;
  if (lower === '/assets/gotham/ally_detective.jpg') return GOTHAM_GENERATED_ASSETS.detective;
  if (lower === '/assets/gotham/ally_oracle.jpg') return GOTHAM_GENERATED_ASSETS.oracle;
  if (lower === '/assets/gotham/villain_rogue.jpg') return GOTHAM_GENERATED_ASSETS.villain;

  // Preserve custom user uploads and already-resolved Gotham URLs
  if (
    lower.startsWith('data:') ||
    lower.startsWith('http://') ||
    lower.startsWith('https://') ||
    lower.startsWith('blob:') ||
    lower.startsWith('/assets/gotham/')
  ) {
    return null;
  }

  // 1. Direct filename table lookup FIRST so explicit icon tokens (e.g. alfred.png, penguin.png, lucius.png) always hit their exact portrait
  if (trimmed && !isLegacyTymeriaAssetPath(trimmed)) {
    const clean = trimmed.split('/').pop() || trimmed;
    const key = clean.includes('.') ? clean.toLowerCase() : `${clean.toLowerCase()}.png`;
    if (GOTHAM_AVATAR_MAP[key]) {
      return GOTHAM_AVATAR_MAP[key];
    }
  }

  // 2. Check built-in Tymeria /assets/images/lowres_*.png portrait paths
  if (isLegacyTymeriaAssetPath(trimmed)) {
    for (const [token, gothamUrl] of Object.entries(LEGACY_TYMERIA_PORTRAIT_TO_GOTHAM)) {
      if (lower.includes(token)) {
        return gothamUrl;
      }
    }
  }

  // 3. Specific character keyword matching (individual Gotham cast before generic fallbacks)
  const hintText = `${trimmed} ${contextHint}`.toLowerCase();
  if (/\b(alfred|pennyworth|butler|hologram|batcomputer)\b/.test(hintText)) {
    return GOTHAM_GENERATED_ASSETS.alfred;
  }
  if (/\b(lucius|fox|waynetech|engineer|quartermaster)\b/.test(hintText)) {
    return GOTHAM_GENERATED_ASSETS.lucius;
  }
  if (/\b(catwoman|selina|kyle|burglar|thief|fence)\b/.test(hintText)) {
    return GOTHAM_GENERATED_ASSETS.catwoman;
  }
  if (/\b(oracle|barbara|batgirl|clocktower|hacker|informant|broker|medic)\b/.test(hintText)) {
    return GOTHAM_GENERATED_ASSETS.oracle;
  }
  if (/\b(montoya|renee|captain|officer|gcpd|precinct|patrol)\b/.test(hintText)) {
    return GOTHAM_GENERATED_ASSETS.montoya;
  }
  if (/\b(two-?face|harvey|dent|prosecutor|coin)\b/.test(hintText)) {
    return GOTHAM_GENERATED_ASSETS.twoface;
  }
  if (/\b(penguin|cobblepot|oswald|iceberg|falcone|maroni|mobster|syndicate|boss)\b/.test(hintText)) {
    return GOTHAM_GENERATED_ASSETS.penguin;
  }
  if (/\b(joker|clown|harley|quinn|riddler|nigma|nygma|maniac)\b/.test(hintText)) {
    return GOTHAM_GENERATED_ASSETS.joker;
  }
  if (/\b(scarecrow|crane|fear toxin|toxin|poison|fear|alchemist)\b/.test(hintText)) {
    return GOTHAM_GENERATED_ASSETS.scarecrow;
  }
  if (/\b(bane|venom|warlord|juggernaut|enforcer|mercenary|thug|goon|talon|assassin|inmate|bruiser)\b/.test(hintText)) {
    return GOTHAM_GENERATED_ASSETS.bane;
  }
  if (/\b(gordon|commissioner|detective|inspector|warden)\b/.test(hintText)) {
    return GOTHAM_GENERATED_ASSETS.detective;
  }
  if (
    /\b(batman|bruce|wayne|dark knight|vigilante|nightwing|robin|bat-?man|successor)\b/.test(
      hintText
    )
  ) {
    return GOTHAM_GENERATED_ASSETS.vigilante;
  }
  if (
    /\b(arkham|asylum|crime alley|alley|sewer|docks|narrows|batcave|cave|station|terminal|shrine|monument|facility)\b/.test(
      hintText
    )
  ) {
    return GOTHAM_GENERATED_ASSETS.asylumAlleyBg;
  }
  if (/\b(skyline|wayne tower|rooftop|signal|spire|bridge)\b/.test(hintText)) {
    return GOTHAM_GENERATED_ASSETS.skylineBackdrop;
  }

  // 4. Noir fallback (never falls back to medieval fantasy)
  return GOTHAM_GENERATED_ASSETS.detective;
}

// All 8 Environment Themes re-imagined for Gotham: Nocturne of Shadows
export const GOTHAM_ENVIRONMENT_THEMES: Record<EnvironmentThemeId, EnvironmentTheme> = {
  castle: {
    id: 'castle',
    name: 'Gotham Skyline',
    label: 'Gotham Midnight Skyline',
    subtitle: 'Gargoyle spires & GCPD searchlight',
    token: 'bg_city.jpg',
    standardImage: GOTHAM_GENERATED_ASSETS.skylineBackdrop,
    skyColor: '#050811',
    groundColor: '#0b101d',
    vignetteTint: 'rgba(34, 62, 108, 0.28)',
    accentColor: '#93c5fd',
    particles: 'mist',
  },
  town: {
    id: 'town',
    name: 'Midtown & Bowery',
    label: 'Rain-Slicked Midtown',
    subtitle: 'Amber streetlamps & Gothic towers',
    token: 'bg_town.jpg',
    standardImage: GOTHAM_GENERATED_ASSETS.skylineBackdrop,
    skyColor: '#070910',
    groundColor: '#10131c',
    vignetteTint: 'rgba(182, 128, 52, 0.22)',
    accentColor: '#f5c46b',
    particles: 'mist',
  },
  dungeon: {
    id: 'dungeon',
    name: 'Arkham & Crime Alley',
    label: 'Crime Alley & Arkham Gates',
    subtitle: 'Wrought-iron gates & midnight fog',
    token: 'bg_dungeon.jpg',
    standardImage: GOTHAM_GENERATED_ASSETS.asylumAlleyBg,
    skyColor: '#05070c',
    groundColor: '#0a0e16',
    vignetteTint: 'rgba(42, 82, 126, 0.28)',
    accentColor: '#60a5fa',
    particles: 'mist',
  },
  forest: {
    id: 'forest',
    name: 'Robinson Park',
    label: 'Robinson Park Nightfall',
    subtitle: 'Fog-wrapped conservatory & alley iron',
    token: 'bg_forest.jpg',
    standardImage: GOTHAM_GENERATED_ASSETS.asylumAlleyBg,
    skyColor: '#040a0a',
    groundColor: '#081414',
    vignetteTint: 'rgba(22, 92, 74, 0.28)',
    accentColor: '#34d399',
    particles: 'mist',
  },
  swamp: {
    id: 'swamp',
    name: 'The Narrows',
    label: 'The Narrows & Harbor Docks',
    subtitle: 'Toxic mist & wet cobblestones',
    token: 'bg_swamp.jpg',
    standardImage: GOTHAM_GENERATED_ASSETS.asylumAlleyBg,
    skyColor: '#04090c',
    groundColor: '#09141a',
    vignetteTint: 'rgba(28, 96, 98, 0.28)',
    accentColor: '#2dd4bf',
    particles: 'mist',
  },
  mountain: {
    id: 'mountain',
    name: 'Wayne Rooftops',
    label: 'Wayne Tower Gargoyle Heights',
    subtitle: 'Storm clouds & high Gothic spires',
    token: 'bg_mountain.jpg',
    standardImage: GOTHAM_GENERATED_ASSETS.skylineBackdrop,
    skyColor: '#060a14',
    groundColor: '#0d1526',
    vignetteTint: 'rgba(68, 98, 146, 0.26)',
    accentColor: '#cbd5e1',
    particles: 'mist',
  },
  desert: {
    id: 'desert',
    name: 'Industrial Foundry',
    label: 'Ace Chemicals & Foundry Row',
    subtitle: 'Smoldering stacks & crimson neon',
    token: 'bg_desert.jpg',
    standardImage: GOTHAM_GENERATED_ASSETS.asylumAlleyBg,
    skyColor: '#0e0708',
    groundColor: '#1a0c0e',
    vignetteTint: 'rgba(162, 52, 52, 0.24)',
    accentColor: '#f87171',
    particles: 'embers',
  },
  tundra: {
    id: 'tundra',
    name: 'Iceberg Pier',
    label: 'Iceberg Lounge & Frozen Pier',
    subtitle: 'Sub-zero squalls & cryo blue glow',
    token: 'bg_tundra.jpg',
    standardImage: GOTHAM_GENERATED_ASSETS.skylineBackdrop,
    skyColor: '#050b16',
    groundColor: '#0b182c',
    vignetteTint: 'rgba(72, 152, 224, 0.26)',
    accentColor: '#7dd3fc',
    particles: 'snow',
  },
};

export const GOTHAM_ENVIRONMENT_THEME_LIST: EnvironmentTheme[] = [
  GOTHAM_ENVIRONMENT_THEMES.castle,
  GOTHAM_ENVIRONMENT_THEMES.dungeon,
  GOTHAM_ENVIRONMENT_THEMES.town,
  GOTHAM_ENVIRONMENT_THEMES.forest,
  GOTHAM_ENVIRONMENT_THEMES.swamp,
  GOTHAM_ENVIRONMENT_THEMES.mountain,
  GOTHAM_ENVIRONMENT_THEMES.desert,
  GOTHAM_ENVIRONMENT_THEMES.tundra,
];

const toGothamTemplate = (id: BiomeType, theme: EnvironmentTheme): BackgroundTemplate => ({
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

export const GOTHAM_BACKGROUND_TEMPLATE_LIST: BackgroundTemplate[] = [
  toGothamTemplate('city', GOTHAM_ENVIRONMENT_THEMES.castle),
  toGothamTemplate('dungeon', GOTHAM_ENVIRONMENT_THEMES.dungeon),
  toGothamTemplate('town', GOTHAM_ENVIRONMENT_THEMES.town),
  toGothamTemplate('forest', GOTHAM_ENVIRONMENT_THEMES.forest),
  toGothamTemplate('swamp', GOTHAM_ENVIRONMENT_THEMES.swamp),
  toGothamTemplate('mountain', GOTHAM_ENVIRONMENT_THEMES.mountain),
  toGothamTemplate('desert', GOTHAM_ENVIRONMENT_THEMES.desert),
  toGothamTemplate('tundra', GOTHAM_ENVIRONMENT_THEMES.tundra),
];

// Crisp 16x16 Batman / Detective Pixel-Art Gadget & Equipment SVG Builder
const makeGothamItemSvg = (bg: string, border: string, pixels: string): string =>
  svgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="64" height="64" shape-rendering="crispEdges">
  <rect width="16" height="16" fill="#06080d" />
  <rect x="1" y="1" width="14" height="14" fill="${bg}" />
  <rect x="1" y="1" width="14" height="1" fill="${border}" opacity="0.65" />
  <rect x="1" y="1" width="1" height="14" fill="${border}" opacity="0.45" />
  <rect x="1" y="14" width="14" height="1" fill="#000000" opacity="0.7" />
  <rect x="14" y="1" width="1" height="14" fill="#000000" opacity="0.7" />
  ${pixels}
</svg>`);

const BATARANG_PIXELS = (metal: string, edge: string, core: string) => `
  <rect x="2" y="5" width="3" height="2" fill="${metal}" />
  <rect x="11" y="5" width="3" height="2" fill="${metal}" />
  <rect x="3" y="7" width="10" height="2" fill="${metal}" />
  <rect x="6" y="5" width="1" height="2" fill="${metal}" />
  <rect x="9" y="5" width="1" height="2" fill="${metal}" />
  <rect x="7" y="6" width="2" height="4" fill="${core}" />
  <rect x="5" y="9" width="2" height="1" fill="${metal}" />
  <rect x="9" y="9" width="2" height="1" fill="${metal}" />
  <rect x="2" y="5" width="2" height="1" fill="${edge}" />
  <rect x="12" y="5" width="2" height="1" fill="${edge}" />
  <rect x="7" y="10" width="2" height="1" fill="${edge}" />
`;

const MED_INJECTOR_PIXELS = (fluid: string, glow: string) => `
  <rect x="7" y="2" width="2" height="2" fill="#94a3b8" />
  <rect x="5" y="4" width="6" height="1" fill="#cbd5e1" />
  <rect x="6" y="5" width="4" height="6" fill="#1e293b" />
  <rect x="6" y="6" width="4" height="4" fill="${fluid}" />
  <rect x="7" y="7" width="1" height="2" fill="${glow}" />
  <rect x="7" y="11" width="2" height="2" fill="#e2e8f0" />
  <rect x="7" y="13" width="2" height="1" fill="#94a3b8" />
`;

export const GOTHAM_ITEM_SVG_MAP: Record<string, string> = {
  // Tactical Batarang (replaces sword)
  sword: makeGothamItemSvg('#0c1220', '#94a3b8', BATARANG_PIXELS('#334155', '#e2e8f0', '#0f172a')),
  // Carbon-Gold Heavy Batarang (replaces greatsword)
  sword_great: makeGothamItemSvg('#111626', '#f5c46b', BATARANG_PIXELS('#1e293b', '#fde047', '#dfb563')),
  // Electrified Shock Baton (replaces hammer)
  hammer: makeGothamItemSvg('#0d1628', '#38bdf8', `
    <rect x="10" y="3" width="3" height="2" fill="#38bdf8" />
    <rect x="9" y="4" width="2" height="2" fill="#7dd3fc" />
    <rect x="7" y="6" width="3" height="2" fill="#475569" />
    <rect x="5" y="8" width="3" height="2" fill="#334155" />
    <rect x="3" y="10" width="3" height="2" fill="#1e293b" />
    <rect x="11" y="2" width="1" height="1" fill="#e0f2fe" />
    <rect x="13" y="5" width="1" height="1" fill="#e0f2fe" />
  `),
  // Grapnel Launcher (replaces bow)
  bow: makeGothamItemSvg('#0f141f', '#cbd5e1', `
    <rect x="9" y="3" width="4" height="2" fill="#e2e8f0" />
    <rect x="11" y="5" width="2" height="1" fill="#94a3b8" />
    <rect x="5" y="6" width="6" height="3" fill="#334155" />
    <rect x="4" y="9" width="3" height="4" fill="#1e293b" />
    <rect x="6" y="7" width="3" height="1" fill="#f5c46b" />
    <rect x="3" y="5" width="2" height="1" fill="#64748b" />
  `),
  // Micro-Stealth Batarang (replaces dagger)
  dagger: makeGothamItemSvg('#0a1524', '#38bdf8', BATARANG_PIXELS('#1e3a5f', '#7dd3fc', '#38bdf8')),
  // Kevlar Batsuit Chestplate (replaces armor_leather)
  armor_leather: makeGothamItemSvg('#0d111a', '#64748b', `
    <rect x="4" y="3" width="3" height="2" fill="#334155" />
    <rect x="9" y="3" width="3" height="2" fill="#334155" />
    <rect x="4" y="5" width="8" height="7" fill="#1e293b" />
    <rect x="5" y="6" width="6" height="2" fill="#0f172a" />
    <rect x="6" y="6" width="4" height="1" fill="#f5c46b" />
    <rect x="5" y="9" width="6" height="1" fill="#475569" />
    <rect x="5" y="11" width="6" height="1" fill="#f5c46b" />
  `),
  // Armored Gauntlet & Scalloped Cape Guard (replaces shield)
  shield: makeGothamItemSvg('#0d1322', '#93c5fd', `
    <rect x="4" y="3" width="8" height="6" fill="#1e293b" />
    <rect x="5" y="9" width="6" height="3" fill="#0f172a" />
    <rect x="4" y="4" width="1" height="5" fill="#94a3b8" />
    <rect x="11" y="4" width="1" height="5" fill="#94a3b8" />
    <rect x="6" y="5" width="4" height="2" fill="#f5c46b" />
    <rect x="7" y="7" width="2" height="2" fill="#f5c46b" />
  `),
  // Tactical Med-Stim Injectors
  potion_red: makeGothamItemSvg('#1f0b10', '#f87171', MED_INJECTOR_PIXELS('#dc2626', '#fca5a5')),
  potion_red_small: makeGothamItemSvg('#1f0b10', '#fca5a5', MED_INJECTOR_PIXELS('#ef4444', '#fecaca')),
  potion_red_large: makeGothamItemSvg('#24090e', '#ef4444', MED_INJECTOR_PIXELS('#b91c1c', '#f87171')),
  potion_red_epic: makeGothamItemSvg('#24120c', '#f5c46b', MED_INJECTOR_PIXELS('#dc2626', '#fde047')),
  // Antidote / Cryo-Serum Canisters
  potion_blue: makeGothamItemSvg('#0a162b', '#60a5fa', MED_INJECTOR_PIXELS('#2563eb', '#93c5fd')),
  potion_blue_small: makeGothamItemSvg('#0a162b', '#93c5fd', MED_INJECTOR_PIXELS('#3b82f6', '#bfdbfe')),
  potion_blue_large: makeGothamItemSvg('#081224', '#38bdf8', MED_INJECTOR_PIXELS('#0284c7', '#7dd3fc')),
  // Forensic Bio-Vials (replaces herbs)
  herb_red: makeGothamItemSvg('#0b1d17', '#34d399', MED_INJECTOR_PIXELS('#10b981', '#a7f3d0')),
  herb_blue: makeGothamItemSvg('#0c1726', '#38bdf8', MED_INJECTOR_PIXELS('#06b6d4', '#cffafe')),
  // Waynetech Titanium Alloy Plate
  ingot_iron: makeGothamItemSvg('#11161f', '#94a3b8', `
    <rect x="4" y="6" width="8" height="2" fill="#cbd5e1" />
    <rect x="3" y="8" width="10" height="3" fill="#64748b" />
    <rect x="5" y="7" width="6" height="1" fill="#f8fafc" />
    <rect x="7" y="9" width="2" height="1" fill="#f5c46b" />
  `),
  // Smoke Pellet (replaces grain)
  grain: makeGothamItemSvg('#12161f', '#cbd5e1', `
    <rect x="5" y="5" width="6" height="6" fill="#475569" />
    <rect x="6" y="4" width="4" height="8" fill="#64748b" />
    <rect x="6" y="6" width="2" height="2" fill="#e2e8f0" />
    <rect x="7" y="3" width="2" height="1" fill="#94a3b8" />
  `),
  // Diner Coffee Thermos (replaces ale)
  ale: makeGothamItemSvg('#18130e', '#f5c46b', `
    <rect x="5" y="3" width="6" height="2" fill="#94a3b8" />
    <rect x="5" y="5" width="6" height="8" fill="#334155" />
    <rect x="6" y="7" width="4" height="2" fill="#f5c46b" />
    <rect x="11" y="6" width="2" height="4" fill="#475569" />
  `),
  // Evidence Crate / Utility Kit (replaces log_wood)
  log_wood: makeGothamItemSvg('#11151d', '#94a3b8', `
    <rect x="3" y="5" width="10" height="7" fill="#1e293b" />
    <rect x="4" y="6" width="8" height="5" fill="#334155" />
    <rect x="6" y="4" width="4" height="1" fill="#94a3b8" />
    <rect x="7" y="7" width="2" height="2" fill="#f5c46b" />
  `),
  // Cryptographic Sequencer (replaces fish)
  fish: makeGothamItemSvg('#091624', '#38bdf8', `
    <rect x="4" y="4" width="8" height="9" fill="#1e293b" />
    <rect x="5" y="5" width="6" height="4" fill="#0ea5e9" />
    <rect x="6" y="6" width="3" height="1" fill="#e0f2fe" />
    <rect x="5" y="10" width="2" height="2" fill="#f5c46b" />
    <rect x="9" y="10" width="2" height="2" fill="#34d399" />
  `),
  // GCPD Case Dossier (replaces notebook)
  notebook: makeGothamItemSvg('#181510', '#e5c17b', `
    <rect x="4" y="3" width="8" height="10" fill="#a6814c" />
    <rect x="5" y="4" width="6" height="8" fill="#f1e4c6" />
    <rect x="6" y="6" width="4" height="1" fill="#334155" />
    <rect x="6" y="8" width="3" height="1" fill="#334155" />
    <rect x="6" y="10" width="4" height="1" fill="#cf564e" />
  `),
  // Encrypted Bat-Computer Log (replaces chronicle)
  chronicle: makeGothamItemSvg('#0a1426', '#60a5fa', `
    <rect x="3" y="4" width="10" height="8" fill="#1e293b" />
    <rect x="4" y="5" width="8" height="6" fill="#0f172a" />
    <rect x="5" y="6" width="6" height="1" fill="#38bdf8" />
    <rect x="5" y="8" width="4" height="1" fill="#93c5fd" />
    <rect x="10" y="9" width="1" height="1" fill="#f5c46b" />
  `),
  // Arkham Patient File (replaces book_evil)
  book_evil: makeGothamItemSvg('#1f0a14', '#f43f5e', `
    <rect x="4" y="3" width="8" height="10" fill="#3b0718" />
    <rect x="5" y="4" width="6" height="8" fill="#6b102c" />
    <rect x="6" y="6" width="4" height="1" fill="#fda4af" />
    <rect x="7" y="8" width="2" height="2" fill="#f43f5e" />
  `),
};

export const GOTHAM_DEFAULT_ITEM_SVG = makeGothamItemSvg('#0d1422', '#f5c46b', `
  <rect x="4" y="5" width="8" height="6" fill="#334155" />
  <rect x="5" y="6" width="6" height="4" fill="#1e293b" />
  <rect x="6" y="7" width="4" height="2" fill="#f5c46b" />
`);

export const GOTHAM_LORE_BLUEPRINT = svgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 48" width="480" height="240" shape-rendering="crispEdges">
  <rect width="96" height="48" fill="#07101e" />
  <rect x="1" y="1" width="94" height="46" fill="none" stroke="#60a5fa" stroke-width="1" />
  <rect x="3" y="3" width="90" height="42" fill="#0b172b" />
  <!-- Blueprint Grid -->
  <rect x="3" y="14" width="90" height="1" fill="#1e3a5f" opacity="0.65" />
  <rect x="3" y="26" width="90" height="1" fill="#1e3a5f" opacity="0.65" />
  <rect x="3" y="38" width="90" height="1" fill="#1e3a5f" opacity="0.65" />
  <rect x="24" y="3" width="1" height="42" fill="#1e3a5f" opacity="0.65" />
  <rect x="48" y="3" width="1" height="42" fill="#1e3a5f" opacity="0.65" />
  <rect x="72" y="3" width="1" height="42" fill="#1e3a5f" opacity="0.65" />
  <!-- Gotham Skyline Blueprint Silhouette -->
  <rect x="10" y="22" width="10" height="18" fill="#172c4d" />
  <rect x="22" y="12" width="12" height="28" fill="#1e3a5f" />
  <rect x="27" y="7" width="2" height="5" fill="#93c5fd" />
  <rect x="38" y="18" width="14" height="22" fill="#172c4d" />
  <rect x="56" y="15" width="10" height="25" fill="#1e3a5f" />
  <rect x="70" y="24" width="16" height="16" fill="#172c4d" />
  <!-- Target Markers & Patrol Route -->
  <rect x="14" y="33" width="6" height="2" fill="#f5c46b" />
  <rect x="26" y="29" width="6" height="2" fill="#f5c46b" />
  <rect x="40" y="32" width="8" height="2" fill="#f5c46b" />
  <rect x="58" y="28" width="8" height="2" fill="#f5c46b" />
  <rect x="76" y="20" width="4" height="4" fill="#ef4444" />
</svg>`);

export const GOTHAM_LORE_BAT_SIGNAL = svgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 48" width="480" height="240" shape-rendering="crispEdges">
  <rect width="96" height="48" fill="#060811" />
  <rect x="1" y="1" width="94" height="46" fill="none" stroke="#f5c46b" stroke-width="1" />
  <!-- Searchlight Glow Disc -->
  <rect x="34" y="10" width="28" height="28" fill="#f5c46b" opacity="0.18" />
  <rect x="38" y="14" width="20" height="20" fill="#fde047" opacity="0.88" />
  <!-- Pixel Bat Silhouette -->
  <rect x="40" y="21" width="16" height="5" fill="#070910" />
  <rect x="42" y="19" width="3" height="2" fill="#070910" />
  <rect x="51" y="19" width="3" height="2" fill="#070910" />
  <rect x="46" y="18" width="1" height="3" fill="#070910" />
  <rect x="49" y="18" width="1" height="3" fill="#070910" />
  <rect x="46" y="20" width="4" height="8" fill="#070910" />
  <rect x="43" y="26" width="2" height="2" fill="#070910" />
  <rect x="51" y="26" width="2" height="2" fill="#070910" />
</svg>`);

export const GOTHAM_PRESET_LORE_DRAWINGS = [
  { id: 'realm_sketch', label: 'Gotham Sector Blueprint', url: GOTHAM_LORE_BLUEPRINT },
  { id: 'sun_seal', label: 'Midnight Bat-Signal Crest', url: GOTHAM_LORE_BAT_SIGNAL },
  { id: 'sun_shrine', label: 'Crime Alley & Arkham Gates', url: GOTHAM_GENERATED_ASSETS.asylumAlleyBg },
  { id: 'realm_vista', label: 'Gotham Midnight Skyline', url: GOTHAM_GENERATED_ASSETS.skylineBackdrop },
];
