import {
  CustomBackgroundAsset,
  EnvironmentTheme,
  EnvironmentThemeId,
  WorldNode,
} from '../types';
import {
  BACKGROUND_TEMPLATES,
  BackgroundParticleStyle,
  BiomeType,
  ENVIRONMENT_THEMES,
} from '../static/backgroundData';

export interface ResolvedStageBackground {
  mode: 'template' | 'custom';
  id: string;
  themeId: EnvironmentThemeId;
  templateId: BiomeType;
  label: string;
  imageUrl: string;
  skyColor: string;
  groundColor: string;
  vignetteTint: string;
  accentColor: string;
  particles: BackgroundParticleStyle;
}

const DIRECT_URL_PREFIXES = ['data:', 'http://', 'https://', '/src/', '/assets/', 'blob:'];

export const isDirectBackgroundUrl = (value: string = ''): boolean => {
  const trimmed = value.trim();
  if (!trimmed) return false;
  return DIRECT_URL_PREFIXES.some(prefix => trimmed.toLowerCase().startsWith(prefix));
};

export const themeIdToBiomeType = (themeId: EnvironmentThemeId): BiomeType =>
  themeId === 'castle' ? 'city' : themeId;

export const resolveBiomeFromText = (text: string = ''): BiomeType => {
  const lower = text.toLowerCase();

  // 1. Explicit template ID or legacy token priority (e.g. 'city', 'castle', or 'bg_city.jpg')
  if (lower === 'city' || lower === 'castle' || lower.includes('bg_city') || lower.includes('/city')) return 'city';
  if (lower === 'town' || lower.includes('bg_town') || lower.includes('/town')) return 'town';
  if (lower === 'desert' || lower.includes('bg_desert') || lower.includes('/desert')) return 'desert';
  if (lower === 'swamp' || lower.includes('bg_swamp') || lower.includes('/swamp')) return 'swamp';
  if (lower === 'tundra' || lower.includes('bg_tundra') || lower.includes('/tundra')) return 'tundra';
  if (lower === 'dungeon' || lower.includes('bg_dungeon') || lower.includes('/dungeon')) return 'dungeon';
  if (lower === 'mountain' || lower.includes('bg_mountain') || lower.includes('/mountain')) return 'mountain';
  if (lower === 'forest' || lower.includes('bg_forest') || lower.includes('/forest')) return 'forest';

  // 2. Fallback keyword matching for location names/types
  if (
    lower.includes('desert') ||
    lower.includes('farm') ||
    lower.includes('sand') ||
    lower.includes('oasis') ||
    lower.includes('dune') ||
    lower.includes('sunscorched')
  ) {
    return 'desert';
  }
  if (
    lower.includes('swamp') ||
    lower.includes('lake') ||
    lower.includes('mire') ||
    lower.includes('bog') ||
    lower.includes('reeds') ||
    lower.includes('ford')
  ) {
    return 'swamp';
  }
  if (
    lower.includes('tundra') ||
    lower.includes('highpass') ||
    lower.includes('snow') ||
    lower.includes('frost') ||
    lower.includes('ice')
  ) {
    return 'tundra';
  }
  if (
    lower.includes('dungeon') ||
    lower.includes('mine') ||
    lower.includes('cave') ||
    lower.includes('obsidian') ||
    lower.includes('ironhold') ||
    lower.includes('cellar') ||
    lower.includes('cages')
  ) {
    return 'dungeon';
  }
  if (
    lower.includes('mountain') ||
    lower.includes('ridge') ||
    lower.includes('cliff') ||
    lower.includes('bridge') ||
    lower.includes('bluff')
  ) {
    return 'mountain';
  }
  if (
    lower.includes('castle') ||
    lower.includes('fortress') ||
    lower.includes('keep') ||
    lower.includes('city') ||
    lower.includes('capital') ||
    lower.includes('citadel') ||
    lower.includes('highhaven') ||
    lower.includes('crown')
  ) {
    return 'city';
  }
  if (
    lower.includes('town') ||
    lower.includes('village') ||
    lower.includes('oakhaven') ||
    lower.includes('millbrook') ||
    lower.includes('tavern') ||
    lower.includes('market') ||
    lower.includes('homestead')
  ) {
    return 'town';
  }
  return 'forest';
};

export const resolveEnvironmentThemeId = (
  explicitTheme?: EnvironmentThemeId | string,
  legacyRef: string = '',
  fallbackContext: string = ''
): EnvironmentThemeId => {
  const normalizedExplicit = (explicitTheme || '').trim().toLowerCase();
  if (normalizedExplicit === 'city' || normalizedExplicit === 'castle') return 'castle';
  if (normalizedExplicit && normalizedExplicit in ENVIRONMENT_THEMES) {
    return normalizedExplicit as EnvironmentThemeId;
  }

  const normalizedRef = (legacyRef || '').trim().toLowerCase();
  const tokenMatch = Object.values(ENVIRONMENT_THEMES).find(
    t => t.id === normalizedRef || t.token === normalizedRef
  );
  if (tokenMatch) return tokenMatch.id;

  const biome = resolveBiomeFromText(`${legacyRef} ${fallbackContext}`);
  return biome === 'city' ? 'castle' : biome;
};

export const resolveStageBackground = (
  backgroundRef: string = '',
  fallbackContext: string = '',
  customBackgrounds: CustomBackgroundAsset[] = [],
  explicitThemeId?: EnvironmentThemeId,
  themeLibrary: Record<EnvironmentThemeId, EnvironmentTheme> = ENVIRONMENT_THEMES
): ResolvedStageBackground => {
  const trimmedRef = (backgroundRef || '').trim();
  const resolvedThemeId = resolveEnvironmentThemeId(explicitThemeId, trimmedRef, fallbackContext);
  const theme = themeLibrary[resolvedThemeId] || themeLibrary.forest || ENVIRONMENT_THEMES.forest;
  const fallbackTemplateId = themeIdToBiomeType(theme.id);

  // 1. Saved modder CustomBackgroundAsset lookup by ID
  if (trimmedRef) {
    const customMatch = customBackgrounds.find(asset => asset.id === trimmedRef);
    if (customMatch) {
      return {
        mode: 'custom',
        id: customMatch.id,
        themeId: theme.id,
        templateId: fallbackTemplateId,
        label: customMatch.name || 'Custom Background',
        imageUrl: customMatch.dataUrl,
        skyColor: '#090a0c',
        groundColor: '#0b0d0e',
        vignetteTint: 'rgba(0, 0, 0, 0.25)',
        accentColor: theme.accentColor || '#d9b664',
        particles: 'none',
      };
    }
  }

  // 2. Legacy token match (e.g. 'bg_city.jpg', 'bg_dungeon.jpg', 'forest') uses theme's standard image
  const exactTokenTheme = Object.values(themeLibrary).find(
    t => t.id === trimmedRef || t.token === trimmedRef
  );
  if (exactTokenTheme) {
    return {
      mode: 'template',
      id: exactTokenTheme.id,
      themeId: exactTokenTheme.id,
      templateId: themeIdToBiomeType(exactTokenTheme.id),
      label: exactTokenTheme.name,
      imageUrl: exactTokenTheme.standardImage,
      skyColor: exactTokenTheme.skyColor,
      groundColor: exactTokenTheme.groundColor,
      vignetteTint: exactTokenTheme.vignetteTint,
      accentColor: exactTokenTheme.accentColor,
      particles: exactTokenTheme.particles,
    };
  }

  // 3. Direct custom image URL or uploaded Data URI on the node/step itself
  if (isDirectBackgroundUrl(trimmedRef)) {
    return {
      mode: 'custom',
      id: trimmedRef,
      themeId: theme.id,
      templateId: fallbackTemplateId,
      label: 'Custom Image',
      imageUrl: trimmedRef,
      skyColor: '#090a0c',
      groundColor: '#0b0d0e',
      vignetteTint: 'rgba(0, 0, 0, 0.25)',
      accentColor: theme.accentColor || '#d9b664',
      particles: 'none',
    };
  }

  // 4. Default when no custom background is defined: return standard image from Environment Theme library
  const tpl = BACKGROUND_TEMPLATES[fallbackTemplateId] || BACKGROUND_TEMPLATES.forest;
  return {
    mode: 'template',
    id: theme.id,
    themeId: theme.id,
    templateId: fallbackTemplateId,
    label: theme.name || tpl.name,
    imageUrl: theme.standardImage || tpl.imageUrl,
    skyColor: theme.skyColor,
    groundColor: theme.groundColor,
    vignetteTint: theme.vignetteTint,
    accentColor: theme.accentColor,
    particles: theme.particles,
  };
};

export const resolveLocationStageBackground = (
  location?: Partial<WorldNode> | null,
  customBackgrounds: CustomBackgroundAsset[] = [],
  themeLibrary: Record<EnvironmentThemeId, EnvironmentTheme> = ENVIRONMENT_THEMES
): ResolvedStageBackground =>
  resolveStageBackground(
    location?.backgroundImage || '',
    `${location?.name || ''} ${location?.type || ''}`,
    customBackgrounds,
    location?.environmentTheme,
    themeLibrary
  );

export const createCustomBackgroundAsset = (
  name: string,
  dataUrl: string,
  id: string = `custom_bg_${Date.now()}`
): CustomBackgroundAsset => ({
  id,
  name: name.trim() || 'Custom Background',
  dataUrl,
  createdAt: Date.now(),
});

export const pruneDeletedCustomBackgroundFromNodes = (
  nodes: Record<string, WorldNode>,
  deletedBgId: string
): Record<string, WorldNode> => {
  const next: Record<string, WorldNode> = {};
  Object.entries(nodes).forEach(([nodeId, node]) => {
    next[nodeId] =
      node.backgroundImage === deletedBgId
        ? { ...node, backgroundImage: '' }
        : node;
  });
  return next;
};
