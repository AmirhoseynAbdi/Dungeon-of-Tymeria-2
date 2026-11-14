import { AgentAction, DamageType, VFXType } from '../types';
import { SPELLS } from '../static/spellData';
import { ABILITIES } from '../static/abilityData';

export type SpellSchool =
  | 'PYROMANCY'
  | 'CRYOMANCY'
  | 'ELECTROMANCY'
  | 'ARCANE'
  | 'HOLY'
  | 'HEMOMANCY'
  | 'SHADOW'
  | 'NATURE'
  | 'MARTIAL';

export interface VFXProfile {
  vfx: NonNullable<VFXType>;
  label: string;
  school: SpellSchool;
  primaryColor: string;
  secondaryColor: string;
  glowColor: string;
  accentColor: string;
  durationMs: number;
  description: string;
  isSpell: boolean;
}

export const VFX_PROFILES: Record<NonNullable<VFXType>, VFXProfile> = {
  // --- PYROMANCY ---
  fire: {
    vfx: 'fire',
    label: 'Solar Fire Bolt',
    school: 'PYROMANCY',
    primaryColor: '#f97316',
    secondaryColor: '#ef4444',
    glowColor: 'rgba(249, 115, 22, 0.55)',
    accentColor: '#fef08a',
    durationMs: 750,
    description: 'Ignites a blazing solar sigil that erupts into a searing fireball and rising ember vortex.',
    isSpell: true
  },
  scorch: {
    vfx: 'scorch',
    label: 'Scorching Triple Ray',
    school: 'PYROMANCY',
    primaryColor: '#fb923c',
    secondaryColor: '#dc2626',
    glowColor: 'rgba(239, 68, 68, 0.6)',
    accentColor: '#fde047',
    durationMs: 820,
    description: 'Unleashes three converging lances of white-hot plasma that scorch the target.',
    isSpell: true
  },
  meteor: {
    vfx: 'meteor',
    label: 'Cataclysmic Meteor',
    school: 'PYROMANCY',
    primaryColor: '#ef4444',
    secondaryColor: '#991b1b',
    glowColor: 'rgba(220, 38, 38, 0.7)',
    accentColor: '#fef08a',
    durationMs: 1050,
    description: 'Calls down a molten astral meteor that shatters the ground in an expanding magma shockwave.',
    isSpell: true
  },
  divine_fire: {
    vfx: 'divine_fire',
    label: 'Celestial Flame Pillar',
    school: 'HOLY',
    primaryColor: '#facc15',
    secondaryColor: '#f97316',
    glowColor: 'rgba(250, 204, 21, 0.65)',
    accentColor: '#ffffff',
    durationMs: 900,
    description: 'Summons a pillar of consecrated solar radiance ringed by seraphic runes.',
    isSpell: true
  },

  // --- CRYOMANCY ---
  ice: {
    vfx: 'ice',
    label: 'Glacial Shatter Spike',
    school: 'CRYOMANCY',
    primaryColor: '#38bdf8',
    secondaryColor: '#0284c7',
    glowColor: 'rgba(56, 189, 248, 0.55)',
    accentColor: '#e0f2fe',
    durationMs: 780,
    description: 'Crystallizes jagged spires of rime that fracture into razor-sharp frost shards.',
    isSpell: true
  },
  frost_ray: {
    vfx: 'frost_ray',
    label: 'Crystalline Ray of Frost',
    school: 'CRYOMANCY',
    primaryColor: '#67e8f9',
    secondaryColor: '#0ea5e9',
    glowColor: 'rgba(103, 232, 249, 0.6)',
    accentColor: '#ffffff',
    durationMs: 800,
    description: 'Projects a high-velocity subzero beam through a hexagonal frost lens.',
    isSpell: true
  },
  cold: {
    vfx: 'cold',
    label: 'Hoarfrost Nova',
    school: 'CRYOMANCY',
    primaryColor: '#7dd3fc',
    secondaryColor: '#0369a1',
    glowColor: 'rgba(125, 211, 252, 0.5)',
    accentColor: '#f0f9ff',
    durationMs: 760,
    description: 'Freezes the air in an expanding ring of crystalline snowflakes and chilling mist.',
    isSpell: true
  },
  blizzard: {
    vfx: 'blizzard',
    label: 'Howling Winter Vortex',
    school: 'CRYOMANCY',
    primaryColor: '#38bdf8',
    secondaryColor: '#1d4ed8',
    glowColor: 'rgba(59, 130, 246, 0.6)',
    accentColor: '#e0f2fe',
    durationMs: 1000,
    description: 'Engulfs the battlefield in a whipping gale of hailstones and glacial shards.',
    isSpell: true
  },

  // --- ELECTROMANCY ---
  lightning: {
    vfx: 'lightning',
    label: 'Thunderbolt Strike',
    school: 'ELECTROMANCY',
    primaryColor: '#fde047',
    secondaryColor: '#38bdf8',
    glowColor: 'rgba(253, 224, 71, 0.65)',
    accentColor: '#ffffff',
    durationMs: 760,
    description: 'Splits the heavens with a jagged high-voltage bolt and plasma shock ring.',
    isSpell: true
  },
  chain_lightning: {
    vfx: 'chain_lightning',
    label: 'Arcing Tempest Matrix',
    school: 'ELECTROMANCY',
    primaryColor: '#60a5fa',
    secondaryColor: '#fde047',
    glowColor: 'rgba(96, 165, 250, 0.7)',
    accentColor: '#ffffff',
    durationMs: 950,
    description: 'Chains branching voltaic arcs across multiple targets in a stroboscopic storm.',
    isSpell: true
  },
  shockwave_aoe: {
    vfx: 'shockwave_aoe',
    label: 'Kinetic Thunderclap',
    school: 'ELECTROMANCY',
    primaryColor: '#e2e8f0',
    secondaryColor: '#60a5fa',
    glowColor: 'rgba(148, 163, 184, 0.55)',
    accentColor: '#ffffff',
    durationMs: 750,
    description: 'Detonates a concussive sonic wave that ripples across the arena.',
    isSpell: false
  },

  // --- ARCANE & CONTROL ---
  force: {
    vfx: 'force',
    label: 'Arcane Missile Barrage',
    school: 'ARCANE',
    primaryColor: '#c084fc',
    secondaryColor: '#ec4899',
    glowColor: 'rgba(192, 132, 252, 0.6)',
    accentColor: '#fae8ff',
    durationMs: 820,
    description: 'Launches curving darts of pure astral force that converge and detonate on the target.',
    isSpell: true
  },
  mage_armor: {
    vfx: 'mage_armor',
    label: 'Aegis Geometry Matrix',
    school: 'ARCANE',
    primaryColor: '#38bdf8',
    secondaryColor: '#818cf8',
    glowColor: 'rgba(56, 189, 248, 0.55)',
    accentColor: '#e0e7ff',
    durationMs: 820,
    description: 'Weaves interlocking hexagonal force-plates and rotating arcane wards.',
    isSpell: true
  },
  teleport: {
    vfx: 'teleport',
    label: 'Astral Rift Blink',
    school: 'ARCANE',
    primaryColor: '#a855f7',
    secondaryColor: '#38bdf8',
    glowColor: 'rgba(168, 85, 247, 0.6)',
    accentColor: '#f3e8ff',
    durationMs: 750,
    description: 'Folds space through a collapsing dimensional aperture and starlight implosion.',
    isSpell: true
  },
  clairvoyance: {
    vfx: 'clairvoyance',
    label: 'All-Seeing Astral Eye',
    school: 'ARCANE',
    primaryColor: '#60a5fa',
    secondaryColor: '#a855f7',
    glowColor: 'rgba(96, 165, 250, 0.55)',
    accentColor: '#dbeafe',
    durationMs: 800,
    description: 'Opens a luminous divination iris surrounded by orbiting astrolabe rings.',
    isSpell: true
  },
  invisibility: {
    vfx: 'invisibility',
    label: 'Veil of Phasing Mist',
    school: 'ARCANE',
    primaryColor: '#94a3b8',
    secondaryColor: '#38bdf8',
    glowColor: 'rgba(148, 163, 184, 0.45)',
    accentColor: '#f1f5f9',
    durationMs: 750,
    description: 'Refracts light in shimmering prismatic ripples to cloak the caster.',
    isSpell: true
  },
  slow: {
    vfx: 'slow',
    label: 'Chronos Stasis Anchor',
    school: 'ARCANE',
    primaryColor: '#f59e0b',
    secondaryColor: '#78350f',
    glowColor: 'rgba(245, 158, 11, 0.5)',
    accentColor: '#fef3c7',
    durationMs: 800,
    description: 'Binds the target in counter-rotating temporal clockwork gears.',
    isSpell: true
  },
  charm: {
    vfx: 'charm',
    label: 'Siren Enchantment Pulse',
    school: 'ARCANE',
    primaryColor: '#f472b6',
    secondaryColor: '#db2777',
    glowColor: 'rgba(244, 114, 182, 0.55)',
    accentColor: '#fce7f3',
    durationMs: 800,
    description: ' radiates hypnotic rose-gold mandala waves that captivate the mind.',
    isSpell: true
  },
  psychic: {
    vfx: 'psychic',
    label: 'Mind Shatter Resonance',
    school: 'ARCANE',
    primaryColor: '#e879f9',
    secondaryColor: '#7e22ce',
    glowColor: 'rgba(232, 121, 249, 0.6)',
    accentColor: '#fae8ff',
    durationMs: 820,
    description: 'Fractures reality with concentric psionic distortion rings and neural lightning.',
    isSpell: true
  },
  silence: {
    vfx: 'silence',
    label: 'Null-Sound Seal',
    school: 'ARCANE',
    primaryColor: '#818cf8',
    secondaryColor: '#312e81',
    glowColor: 'rgba(129, 140, 248, 0.55)',
    accentColor: '#e0e7ff',
    durationMs: 780,
    description: 'Locks vocal incantations behind an inscribed acoustic suppression rune.',
    isSpell: true
  },

  // --- HOLY & RESTORATION ---
  heal: {
    vfx: 'heal',
    label: 'Sanctuary Restoration',
    school: 'HOLY',
    primaryColor: '#4ade80',
    secondaryColor: '#facc15',
    glowColor: 'rgba(74, 222, 128, 0.6)',
    accentColor: '#dcfce7',
    durationMs: 850,
    description: 'Bathes the target in an emerald-gold cathedral light pillar and rising vitality motes.',
    isSpell: true
  },
  buff: {
    vfx: 'buff',
    label: 'Radiant Benediction',
    school: 'HOLY',
    primaryColor: '#facc15',
    secondaryColor: '#fb923c',
    glowColor: 'rgba(250, 204, 21, 0.55)',
    accentColor: '#fef9c3',
    durationMs: 800,
    description: 'Elevates combat prowess with ascending golden chevrons and a solar halo.',
    isSpell: true
  },
  shield: {
    vfx: 'shield',
    label: 'Bastion of Faith',
    school: 'HOLY',
    primaryColor: '#fbbf24',
    secondaryColor: '#38bdf8',
    glowColor: 'rgba(251, 191, 36, 0.6)',
    accentColor: '#fef3c7',
    durationMs: 820,
    description: 'Projects a crested celestial bulwark surrounded by orbiting sanctuary seals.',
    isSpell: true
  },

  // --- HEMOMANCY ---
  blood: {
    vfx: 'blood',
    label: 'Crimson Cruor Burst',
    school: 'HEMOMANCY',
    primaryColor: '#ef4444',
    secondaryColor: '#7f1d1d',
    glowColor: 'rgba(220, 38, 38, 0.6)',
    accentColor: '#fecaca',
    durationMs: 750,
    description: 'Erupts in a visceral spray of sanguine droplets and arterial arcs.',
    isSpell: true
  },
  blood_lance: {
    vfx: 'blood_lance',
    label: 'Sanguine Impaling Lance',
    school: 'HEMOMANCY',
    primaryColor: '#dc2626',
    secondaryColor: '#450a0a',
    glowColor: 'rgba(220, 38, 38, 0.7)',
    accentColor: '#fca5a5',
    durationMs: 850,
    description: 'Forges a jagged spear of crystallized lifeblood that pierces through armor.',
    isSpell: true
  },
  crimson_pact: {
    vfx: 'crimson_pact',
    label: 'Sacrificial Blood Ritual',
    school: 'HEMOMANCY',
    primaryColor: '#b91c1c',
    secondaryColor: '#f97316',
    glowColor: 'rgba(185, 28, 28, 0.7)',
    accentColor: '#fecaca',
    durationMs: 920,
    description: 'Inscribes a burning sacrificial pentagram that trades vitality for forbidden power.',
    isSpell: true
  },
  hemorrhage: {
    vfx: 'hemorrhage',
    label: 'Arterial Rupture',
    school: 'HEMOMANCY',
    primaryColor: '#dc2626',
    secondaryColor: '#7f1d1d',
    glowColor: 'rgba(220, 38, 38, 0.6)',
    accentColor: '#fecaca',
    durationMs: 780,
    description: 'Tears open cross-cutting crimson gashes that pulse with bleeding energy.',
    isSpell: true
  },

  // --- SHADOW & NECROMANCY ---
  drain: {
    vfx: 'drain',
    label: 'Soul Siphon Tether',
    school: 'SHADOW',
    primaryColor: '#a855f7',
    secondaryColor: '#ef4444',
    glowColor: 'rgba(168, 85, 247, 0.65)',
    accentColor: '#f3e8ff',
    durationMs: 880,
    description: 'Draws swirling crimson-violet essence orbs from the victim into the caster.',
    isSpell: true
  },
  necrotic: {
    vfx: 'necrotic',
    label: 'Abyssal Blight Decay',
    school: 'SHADOW',
    primaryColor: '#a3e635',
    secondaryColor: '#581c87',
    glowColor: 'rgba(163, 230, 53, 0.55)',
    accentColor: '#ecfccb',
    durationMs: 850,
    description: 'Corrupts the target with withering grave-miasma and spectral skull runes.',
    isSpell: true
  },
  hex: {
    vfx: 'hex',
    label: 'Maleficent Hex Sigil',
    school: 'SHADOW',
    primaryColor: '#9333ea',
    secondaryColor: '#be123c',
    glowColor: 'rgba(147, 51, 234, 0.65)',
    accentColor: '#f3e8ff',
    durationMs: 840,
    description: 'Brands the victim with a rotating occult seal that amplifies incoming harm.',
    isSpell: true
  },
  bane: {
    vfx: 'bane',
    label: 'Chains of Despair',
    school: 'SHADOW',
    primaryColor: '#f43f5e',
    secondaryColor: '#4c0519',
    glowColor: 'rgba(244, 63, 94, 0.55)',
    accentColor: '#ffe4e6',
    durationMs: 800,
    description: 'Crushes resolve beneath descending shadow chains and ominous dread runes.',
    isSpell: true
  },
  blind: {
    vfx: 'blind',
    label: 'Umbral Eclipse Shroud',
    school: 'SHADOW',
    primaryColor: '#64748b',
    secondaryColor: '#0f172a',
    glowColor: 'rgba(100, 116, 139, 0.6)',
    accentColor: '#e2e8f0',
    durationMs: 780,
    description: 'Blots out sight with an eclipsing void corona and slashing shadow veil.',
    isSpell: true
  },

  // --- NATURE & VENOM ---
  poison: {
    vfx: 'poison',
    label: 'Venomous Miasma Cloud',
    school: 'NATURE',
    primaryColor: '#22c55e',
    secondaryColor: '#84cc16',
    glowColor: 'rgba(34, 197, 94, 0.55)',
    accentColor: '#dcfce7',
    durationMs: 800,
    description: 'Releases caustic alchemical fumes and bursting toxic spore globes.',
    isSpell: true
  },
  acid: {
    vfx: 'acid',
    label: 'Vitriolic Corrosion',
    school: 'NATURE',
    primaryColor: '#a3e635',
    secondaryColor: '#15803d',
    glowColor: 'rgba(163, 230, 53, 0.6)',
    accentColor: '#ecfccb',
    durationMs: 780,
    description: 'Melts armor plates with sizzling lime-green vitriol and dissolving waves.',
    isSpell: true
  },
  entangle: {
    vfx: 'entangle',
    label: 'Briar Snare Thicket',
    school: 'NATURE',
    primaryColor: '#16a34a',
    secondaryColor: '#854d0e',
    glowColor: 'rgba(22, 163, 74, 0.55)',
    accentColor: '#bbf7d0',
    durationMs: 850,
    description: 'Coils thorny sylvan vines up from the earth to immobilize the target.',
    isSpell: true
  },
  stone: {
    vfx: 'stone',
    label: 'Granite Monolith Bulwark',
    school: 'NATURE',
    primaryColor: '#a8a29e',
    secondaryColor: '#57534e',
    glowColor: 'rgba(168, 162, 158, 0.5)',
    accentColor: '#f5f5f4',
    durationMs: 800,
    description: 'Raises interlocking tectonic slabs to harden skin like mountain bedrock.',
    isSpell: true
  },

  // --- MARTIAL & PHYSICAL ---
  slash: {
    vfx: 'slash',
    label: 'Steel Cleave Arc',
    school: 'MARTIAL',
    primaryColor: '#f8fafc',
    secondaryColor: '#94a3b8',
    glowColor: 'rgba(248, 250, 252, 0.5)',
    accentColor: '#fef08a',
    durationMs: 620,
    description: 'Carves a razor-sharp crescent arc of flashing steel.',
    isSpell: false
  },
  pierce: {
    vfx: 'pierce',
    label: 'Pinpoint Impale Thrust',
    school: 'MARTIAL',
    primaryColor: '#cbd5e1',
    secondaryColor: '#ef4444',
    glowColor: 'rgba(239, 68, 68, 0.5)',
    accentColor: '#ffffff',
    durationMs: 620,
    description: 'Drives a high-velocity needle thrust straight through vital defenses.',
    isSpell: false
  },
  blunt: {
    vfx: 'blunt',
    label: 'Crushing Impact Tremor',
    school: 'MARTIAL',
    primaryColor: '#fbbf24',
    secondaryColor: '#78350f',
    glowColor: 'rgba(251, 191, 36, 0.5)',
    accentColor: '#fef3c7',
    durationMs: 650,
    description: 'Delivers a bone-shattering concussive blow with radial fracture lines.',
    isSpell: false
  },
  strength: {
    vfx: 'strength',
    label: 'Titan Might Surge',
    school: 'MARTIAL',
    primaryColor: '#f97316',
    secondaryColor: '#b91c1c',
    glowColor: 'rgba(249, 115, 22, 0.55)',
    accentColor: '#ffedd5',
    durationMs: 750,
    description: 'Ignites primal muscular fury with ascending crimson-amber shockwaves.',
    isSpell: false
  },
  speed: {
    vfx: 'speed',
    label: 'Zephyr Reflex Dash',
    school: 'MARTIAL',
    primaryColor: '#38bdf8',
    secondaryColor: '#facc15',
    glowColor: 'rgba(56, 189, 248, 0.55)',
    accentColor: '#e0f2fe',
    durationMs: 720,
    description: 'Leaves supersonic slipstream trails as agility surges.',
    isSpell: false
  },
  frenzy: {
    vfx: 'frenzy',
    label: 'Berserker Bloodlust',
    school: 'MARTIAL',
    primaryColor: '#ef4444',
    secondaryColor: '#f97316',
    glowColor: 'rgba(239, 68, 68, 0.65)',
    accentColor: '#fee2e2',
    durationMs: 800,
    description: 'Unleashes a savage flurry of clawing crimson slashes.',
    isSpell: false
  },
  bow_shot: {
    vfx: 'bow_shot',
    label: 'Fletched Arrow Volley',
    school: 'MARTIAL',
    primaryColor: '#fde047',
    secondaryColor: '#a16207',
    glowColor: 'rgba(253, 224, 71, 0.5)',
    accentColor: '#ffffff',
    durationMs: 650,
    description: 'Looses a whistling shaft that splits the air before striking home.',
    isSpell: false
  },
  dagger_slash: {
    vfx: 'dagger_slash',
    label: 'Twin Stiletto Cross-Cut',
    school: 'MARTIAL',
    primaryColor: '#e2e8f0',
    secondaryColor: '#64748b',
    glowColor: 'rgba(226, 232, 240, 0.5)',
    accentColor: '#ffffff',
    durationMs: 620,
    description: 'Executes a lightning-fast X-shaped twin blade laceration.',
    isSpell: false
  },
  greatsword_swing: {
    vfx: 'greatsword_swing',
    label: 'Colossal Greatsword Cleave',
    school: 'MARTIAL',
    primaryColor: '#f8fafc',
    secondaryColor: '#ef4444',
    glowColor: 'rgba(239, 68, 68, 0.55)',
    accentColor: '#fef08a',
    durationMs: 720,
    description: 'Swings a heavy two-handed blade in a wide, earth-shaking crescent.',
    isSpell: false
  },
  hammer_smash: {
    vfx: 'hammer_smash',
    label: 'Seismic Warhammer Smash',
    school: 'MARTIAL',
    primaryColor: '#f59e0b',
    secondaryColor: '#78350f',
    glowColor: 'rgba(245, 158, 11, 0.6)',
    accentColor: '#fef3c7',
    durationMs: 750,
    description: 'Craters the battlefield with a heavy anvil-like impact.',
    isSpell: false
  },
  blood_splash: {
    vfx: 'blood_splash',
    label: 'Visceral Wound Spray',
    school: 'MARTIAL',
    primaryColor: '#dc2626',
    secondaryColor: '#7f1d1d',
    glowColor: 'rgba(220, 38, 38, 0.55)',
    accentColor: '#fca5a5',
    durationMs: 650,
    description: 'Sprays crimson droplets upon a heavy physical strike.',
    isSpell: false
  },
  miss: {
    vfx: 'miss',
    label: 'Evaded Strike',
    school: 'MARTIAL',
    primaryColor: '#94a3b8',
    secondaryColor: '#475569',
    glowColor: 'rgba(148, 163, 184, 0.35)',
    accentColor: '#e2e8f0',
    durationMs: 550,
    description: 'The attack whistles harmlessly past a nimble dodge.',
    isSpell: false
  }
};

export function getVfxProfile(vfx: VFXType): VFXProfile {
  if (!vfx || !VFX_PROFILES[vfx]) {
    return VFX_PROFILES.force;
  }
  return VFX_PROFILES[vfx];
}

const DAMAGE_TYPE_FALLBACK_VFX: Record<DamageType, NonNullable<VFXType>> = {
  fire: 'fire',
  ice: 'ice',
  cold: 'frost_ray',
  lightning: 'lightning',
  poison: 'poison',
  force: 'force',
  radiant: 'divine_fire',
  necrotic: 'necrotic',
  psychic: 'psychic',
  charm: 'charm',
  blood: 'blood_lance',
  slashing: 'slash',
  piercing: 'pierce',
  bludgeoning: 'blunt',
  physical: 'slash'
};

/**
 * Resolves the authentic VFXType for any combat action (spell, ability, or weapon attack)
 * so spell casts trigger their specific elemental/arcane choreography rather than generic defaults.
 */
export function resolveActionVfx(action: AgentAction): NonNullable<VFXType> {
  // 1. Check spells (SPELLS registry includes any runtime mod overrides)
  if (action.type === 'spell') {
    const spellMatch =
      SPELLS[action.id] ||
      SPELLS[action.id.toUpperCase()] ||
      Object.values(SPELLS).find(s => s.id === action.id || s.name === action.name);
    if (spellMatch?.vfx) {
      return spellMatch.vfx;
    }
    if (action.damageType && DAMAGE_TYPE_FALLBACK_VFX[action.damageType]) {
      return DAMAGE_TYPE_FALLBACK_VFX[action.damageType];
    }
    if (action.effects?.hp && action.effects.hp > 0) {
      return 'heal';
    }
    if (action.effects?.ac && action.effects.ac > 0) {
      return 'mage_armor';
    }
    return 'force';
  }

  // 2. Check abilities
  if (action.type === 'ability') {
    const abilityMatch =
      ABILITIES[action.id] ||
      ABILITIES[action.id.toUpperCase()] ||
      Object.values(ABILITIES).find(a => a.id === action.id || a.name === action.name);
    if (abilityMatch?.vfx) {
      return abilityMatch.vfx;
    }
  }

  // 3. Fallback by damageType or healing/buff intent
  if (action.damageType && DAMAGE_TYPE_FALLBACK_VFX[action.damageType]) {
    return DAMAGE_TYPE_FALLBACK_VFX[action.damageType];
  }
  if (action.effects?.hp && action.effects.hp > 0) {
    return 'heal';
  }
  if (action.effects && Object.keys(action.effects).length > 0) {
    return 'buff';
  }

  return 'slash';
}
