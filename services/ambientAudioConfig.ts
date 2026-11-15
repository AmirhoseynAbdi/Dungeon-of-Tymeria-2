import {
  AmbientCadence,
  AmbientSoundCueId,
  EnvironmentThemeId,
  LocationAmbientConfig,
  WorldNode,
} from '../types';
import { resolveEnvironmentThemeId } from './backgroundService';

export type AmbientCuePresetId = Exclude<AmbientSoundCueId, 'auto'>;

export interface AmbientCueDefinition {
  id: AmbientCuePresetId;
  label: string;
  description: string;
}

export const AMBIENT_CUE_LIBRARY: Record<AmbientCuePresetId, AmbientCueDefinition> = {
  silent: {
    id: 'silent',
    label: 'Silent (No Ambient)',
    description: 'Pure quiet atmosphere with no background cues.',
  },
  woodland_breeze: {
    id: 'woodland_breeze',
    label: 'Woodland Breeze & Birds',
    description: 'Soft passing leaf gusts and occasional distant songbirds.',
  },
  cavern_drips: {
    id: 'cavern_drips',
    label: 'Cavern Water Drips',
    description: 'Echoing stone water droplets and subtle subterranean air.',
  },
  castle_echoes: {
    id: 'castle_echoes',
    label: 'Stone Hall & Torch Draft',
    description: 'Gentle corridor air swells and soft distant chimes.',
  },
  hearth_fire: {
    id: 'hearth_fire',
    label: 'Hearth Embers & Crackle',
    description: 'Warm occasional fire pops, crackling wood, and twilight air.',
  },
  arid_wind: {
    id: 'arid_wind',
    label: 'Desert Sand Wind',
    description: 'Dry open-air gusts that rise softly and drift away.',
  },
  alpine_gale: {
    id: 'alpine_gale',
    label: 'Highland Wind Swells',
    description: 'Cool passing mountain gusts across pine ridges.',
  },
  marsh_night: {
    id: 'marsh_night',
    label: 'Misty Marsh & Crickets',
    description: 'Quiet twilight swamp with sparse night crickets and frogs.',
  },
  arctic_wind: {
    id: 'arctic_wind',
    label: 'Frost Wind & Chimes',
    description: 'Crisp wintry breeze passing through frozen snowfields.',
  },
};

export const AMBIENT_CUE_OPTIONS: Array<{
  id: AmbientSoundCueId;
  label: string;
  description: string;
}> = [
  {
    id: 'auto',
    label: 'Match Theme (Auto)',
    description: 'Uses the natural soundscape paired with the selected Environment Theme.',
  },
  AMBIENT_CUE_LIBRARY.woodland_breeze,
  AMBIENT_CUE_LIBRARY.cavern_drips,
  AMBIENT_CUE_LIBRARY.castle_echoes,
  AMBIENT_CUE_LIBRARY.hearth_fire,
  AMBIENT_CUE_LIBRARY.arid_wind,
  AMBIENT_CUE_LIBRARY.alpine_gale,
  AMBIENT_CUE_LIBRARY.marsh_night,
  AMBIENT_CUE_LIBRARY.arctic_wind,
  AMBIENT_CUE_LIBRARY.silent,
];

export const THEME_DEFAULT_CUE: Record<EnvironmentThemeId, AmbientCuePresetId> = {
  forest: 'woodland_breeze',
  dungeon: 'cavern_drips',
  castle: 'castle_echoes',
  town: 'hearth_fire',
  desert: 'arid_wind',
  mountain: 'alpine_gale',
  swamp: 'marsh_night',
  tundra: 'arctic_wind',
};

export const CADENCE_INTERVALS_MS: Record<AmbientCadence, [number, number]> = {
  sparse: [12500, 21000],
  natural: [6500, 12500],
  lively: [3200, 6200],
};

export interface ResolvedAmbientPlayback {
  themeId: EnvironmentThemeId;
  cueId: AmbientCuePresetId;
  label: string;
  cadence: AmbientCadence;
  intervalMs: [number, number];
  volume: number;
}

export const getDefaultCueForTheme = (themeId: EnvironmentThemeId): AmbientCuePresetId =>
  THEME_DEFAULT_CUE[themeId] || 'woodland_breeze';

export const resolveLocationAmbientPlayback = (
  location?: Partial<WorldNode> | null
): ResolvedAmbientPlayback => {
  const themeId = resolveEnvironmentThemeId(
    location?.environmentTheme,
    location?.backgroundImage || '',
    `${location?.name || ''} ${location?.type || ''}`
  );

  const cfg: Partial<LocationAmbientConfig> = location?.ambientConfig || {};
  const requestedCue = cfg.cueId && cfg.cueId !== 'auto' ? cfg.cueId : getDefaultCueForTheme(themeId);
  const resolvedCue: AmbientCuePresetId =
    requestedCue in AMBIENT_CUE_LIBRARY ? (requestedCue as AmbientCuePresetId) : getDefaultCueForTheme(themeId);

  const cadence: AmbientCadence =
    cfg.cadence && cfg.cadence in CADENCE_INTERVALS_MS ? cfg.cadence : 'natural';

  const rawVol = typeof cfg.volume === 'number' && !Number.isNaN(cfg.volume) ? cfg.volume : 0.65;
  const volume = Math.max(0.1, Math.min(1, rawVol));

  const cueDef = AMBIENT_CUE_LIBRARY[resolvedCue] || AMBIENT_CUE_LIBRARY.woodland_breeze;

  return {
    themeId,
    cueId: cueDef.id,
    label: cueDef.label,
    cadence,
    intervalMs: CADENCE_INTERVALS_MS[cadence],
    volume,
  };
};

// Backwards-compatible helper preserved for existing callers
export const getAmbientProfileForTheme = (themeId: EnvironmentThemeId) => {
  const cueId = getDefaultCueForTheme(themeId);
  return {
    themeId,
    cueId,
    label: AMBIENT_CUE_LIBRARY[cueId].label,
  };
};

export type NormalizedSpellSoundKey =
  | 'fire'
  | 'ice'
  | 'lightning'
  | 'heal'
  | 'buff'
  | 'shield'
  | 'curse'
  | 'teleport'
  | 'poison'
  | 'arcane';

export const resolveSpellSoundKey = (rawType: string = ''): NormalizedSpellSoundKey => {
  const lower = rawType.toLowerCase().trim();
  if (!lower) return 'arcane';

  if (lower.includes('fire') || lower.includes('flame') || lower.includes('burn') || lower.includes('scorch')) {
    return 'fire';
  }
  if (lower.includes('ice') || lower.includes('cold') || lower.includes('frost') || lower.includes('chill')) {
    return 'ice';
  }
  if (lower.includes('lightning') || lower.includes('shock') || lower.includes('thunder') || lower.includes('bolt')) {
    return 'lightning';
  }
  if (lower.includes('heal') || lower.includes('cure') || lower.includes('mend') || lower.includes('radiant')) {
    return 'heal';
  }
  if (lower.includes('shield') || lower.includes('armor') || lower.includes('ward') || lower.includes('block')) {
    return 'shield';
  }
  if (lower.includes('poison') || lower.includes('venom') || lower.includes('acid') || lower.includes('blight')) {
    return 'poison';
  }
  if (lower.includes('curse') || lower.includes('hex') || lower.includes('drain') || lower.includes('necro') || lower.includes('shadow')) {
    return 'curse';
  }
  if (lower.includes('teleport') || lower.includes('blink') || lower.includes('phase') || lower.includes('dash')) {
    return 'teleport';
  }
  if (lower.includes('buff') || lower.includes('speed') || lower.includes('strength') || lower.includes('stone') || lower.includes('haste')) {
    return 'buff';
  }
  return 'arcane';
};

export type CombatSoundTarget =
  | { kind: 'ui'; key: 'clash' | 'hurt' | 'miss' }
  | { kind: 'spell'; key: NormalizedSpellSoundKey };

const PHYSICAL_VFX_SET = new Set(['slash', 'hit', 'pierce', 'blunt', 'claw', 'bite', 'strike']);

export const resolveCombatSoundTarget = (
  vfx: string | null | undefined,
  actorRole: 'player' | 'enemy'
): CombatSoundTarget => {
  const normalized = (vfx || '').toLowerCase().trim();
  if (normalized === 'miss') {
    return { kind: 'ui', key: 'miss' };
  }
  if (!normalized || PHYSICAL_VFX_SET.has(normalized)) {
    return { kind: 'ui', key: actorRole === 'player' ? 'clash' : 'hurt' };
  }
  return { kind: 'spell', key: resolveSpellSoundKey(normalized) };
};
