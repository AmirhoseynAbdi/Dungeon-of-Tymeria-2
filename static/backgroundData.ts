import { EnvironmentTheme, EnvironmentThemeId } from '../types';

export type BiomeType =
  | 'forest'
  | 'town'
  | 'city'
  | 'desert'
  | 'mountain'
  | 'dungeon'
  | 'swamp'
  | 'tundra';

export type BackgroundParticleStyle =
  | 'fireflies'
  | 'embers'
  | 'snow'
  | 'dust'
  | 'mist'
  | 'none';

export interface BackgroundTemplate {
  id: BiomeType;
  themeId: EnvironmentThemeId;
  token: string;
  name: string;
  subtitle: string;
  imageUrl: string;
  skyColor: string;
  groundColor: string;
  vignetteTint: string;
  accentColor: string;
  particles: BackgroundParticleStyle;
}

export const ENVIRONMENT_THEMES: Record<EnvironmentThemeId, EnvironmentTheme> = {
  forest: {
    id: 'forest',
    name: 'Forest',
    label: 'Ancient Forest',
    subtitle: 'Woodland canopy & fireflies',
    token: 'bg_forest.jpg',
    standardImage: '/assets/images/lowres_bg_forest.png',
    skyColor: '#050b08',
    groundColor: '#09150d',
    vignetteTint: 'rgba(28, 72, 46, 0.24)',
    accentColor: '#a3e635',
    particles: 'fireflies',
  },
  dungeon: {
    id: 'dungeon',
    name: 'Dungeon',
    label: 'Deep Dungeon',
    subtitle: 'Torchlit stone & shadow',
    token: 'bg_dungeon.jpg',
    standardImage: '/assets/images/lowres_bg_dungeon.png',
    skyColor: '#060508',
    groundColor: '#110d14',
    vignetteTint: 'rgba(154, 72, 34, 0.20)',
    accentColor: '#fb923c',
    particles: 'embers',
  },
  castle: {
    id: 'castle',
    name: 'Castle',
    label: 'Royal Castle',
    subtitle: 'Stone citadel & high spires',
    token: 'bg_city.jpg',
    standardImage: '/assets/images/lowres_bg_realm.png',
    skyColor: '#09080e',
    groundColor: '#13111c',
    vignetteTint: 'rgba(185, 140, 62, 0.20)',
    accentColor: '#fcd34d',
    particles: 'dust',
  },
  town: {
    id: 'town',
    name: 'Town',
    label: 'Frontier Town',
    subtitle: 'Warm lanterns & timber street',
    token: 'bg_town.jpg',
    standardImage: '/assets/images/lowres_bg_realm.png',
    skyColor: '#0b0806',
    groundColor: '#16100a',
    vignetteTint: 'rgba(180, 110, 42, 0.24)',
    accentColor: '#fdba74',
    particles: 'embers',
  },
  desert: {
    id: 'desert',
    name: 'Desert',
    label: 'Sun-Scorched Desert',
    subtitle: 'Red mesas & amber dunes',
    token: 'bg_desert.jpg',
    standardImage: '/assets/images/lowres_bg_desert.png',
    skyColor: '#120905',
    groundColor: '#1f1008',
    vignetteTint: 'rgba(180, 95, 38, 0.22)',
    accentColor: '#fbbf24',
    particles: 'dust',
  },
  mountain: {
    id: 'mountain',
    name: 'Mountain',
    label: 'Highland Mountain',
    subtitle: 'Alpine crags & mist wind',
    token: 'bg_mountain.jpg',
    standardImage: '/assets/images/lowres_bg_mountain.png',
    skyColor: '#070b11',
    groundColor: '#101824',
    vignetteTint: 'rgba(92, 128, 168, 0.22)',
    accentColor: '#cbd5e1',
    particles: 'mist',
  },
  swamp: {
    id: 'swamp',
    name: 'Swamp',
    label: 'Shadowed Swamp',
    subtitle: 'Cypress bog & pale mist',
    token: 'bg_swamp.jpg',
    standardImage: '/assets/images/lowres_bg_swamp.png',
    skyColor: '#050a09',
    groundColor: '#0a1714',
    vignetteTint: 'rgba(42, 128, 98, 0.24)',
    accentColor: '#34d399',
    particles: 'mist',
  },
  tundra: {
    id: 'tundra',
    name: 'Tundra',
    label: 'Frostwind Tundra',
    subtitle: 'Frozen ridge & falling snow',
    token: 'bg_tundra.jpg',
    standardImage: '/assets/images/lowres_bg_tundra.png',
    skyColor: '#060c16',
    groundColor: '#0c1b2e',
    vignetteTint: 'rgba(110, 185, 235, 0.22)',
    accentColor: '#e0f2fe',
    particles: 'snow',
  },
};

export const ENVIRONMENT_THEME_LIST: EnvironmentTheme[] = [
  ENVIRONMENT_THEMES.forest,
  ENVIRONMENT_THEMES.dungeon,
  ENVIRONMENT_THEMES.castle,
  ENVIRONMENT_THEMES.town,
  ENVIRONMENT_THEMES.desert,
  ENVIRONMENT_THEMES.mountain,
  ENVIRONMENT_THEMES.swamp,
  ENVIRONMENT_THEMES.tundra,
];

const toTemplate = (id: BiomeType, theme: EnvironmentTheme): BackgroundTemplate => ({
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

export const BACKGROUND_TEMPLATES: Record<BiomeType, BackgroundTemplate> = {
  forest: toTemplate('forest', ENVIRONMENT_THEMES.forest),
  town: toTemplate('town', ENVIRONMENT_THEMES.town),
  city: toTemplate('city', ENVIRONMENT_THEMES.castle),
  desert: toTemplate('desert', ENVIRONMENT_THEMES.desert),
  mountain: toTemplate('mountain', ENVIRONMENT_THEMES.mountain),
  dungeon: toTemplate('dungeon', ENVIRONMENT_THEMES.dungeon),
  swamp: toTemplate('swamp', ENVIRONMENT_THEMES.swamp),
  tundra: toTemplate('tundra', ENVIRONMENT_THEMES.tundra),
};

export const BACKGROUND_TEMPLATE_LIST: BackgroundTemplate[] = [
  BACKGROUND_TEMPLATES.forest,
  BACKGROUND_TEMPLATES.dungeon,
  BACKGROUND_TEMPLATES.city,
  BACKGROUND_TEMPLATES.town,
  BACKGROUND_TEMPLATES.desert,
  BACKGROUND_TEMPLATES.mountain,
  BACKGROUND_TEMPLATES.swamp,
  BACKGROUND_TEMPLATES.tundra,
];
