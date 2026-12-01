import { FontPresetId } from '../types';

export interface FontPresetDefinition {
  id: FontPresetId;
  name: string;
  description: string;
  sampleText: string;
  sansStack: string;
  serifStack: string;
  displayStack: string;
  monoStack: string;
  pixelSmoothing: boolean;
}

export const DEFAULT_FONT_PRESET: FontPresetId = 'pixel';

export const FONT_PRESETS: FontPresetDefinition[] = [
  {
    id: 'pixel',
    name: '16-Bit Pixel',
    description: 'Crisp retro RPG pixel lettering',
    sampleText: 'A Blade of Ash & Gold',
    sansStack: '"Pixelify Sans", ui-sans-serif, system-ui, sans-serif',
    serifStack: '"Silkscreen", "Pixelify Sans", monospace',
    displayStack: '"Silkscreen", "Pixelify Sans", monospace',
    monoStack: '"Pixelify Sans", "JetBrains Mono", ui-monospace, monospace',
    pixelSmoothing: true,
  },
  {
    id: 'fantasy',
    name: 'Dark Fantasy',
    description: 'Storybook serif & engraved titles',
    sampleText: 'A Blade of Ash & Gold',
    sansStack: '"Crimson Pro", Georgia, serif',
    serifStack: '"Cinzel", "Crimson Pro", Georgia, serif',
    displayStack: '"Cinzel", "Crimson Pro", Georgia, serif',
    monoStack: '"JetBrains Mono", ui-monospace, monospace',
    pixelSmoothing: false,
  },
  {
    id: 'classic',
    name: 'Crisp Modern',
    description: 'High-clarity clean reading sans',
    sampleText: 'A Blade of Ash & Gold',
    sansStack: '"Inter", ui-sans-serif, system-ui, sans-serif',
    serifStack: '"Merriweather", Georgia, serif',
    displayStack: '"Merriweather", Georgia, serif',
    monoStack: '"JetBrains Mono", ui-monospace, monospace',
    pixelSmoothing: false,
  },
  {
    id: 'mono',
    name: 'Arcane Mono',
    description: 'Tactical fixed-width chronicle type',
    sampleText: 'A Blade of Ash & Gold',
    sansStack: '"JetBrains Mono", ui-monospace, monospace',
    serifStack: '"JetBrains Mono", ui-monospace, monospace',
    displayStack: '"JetBrains Mono", ui-monospace, monospace',
    monoStack: '"JetBrains Mono", ui-monospace, monospace',
    pixelSmoothing: false,
  },
  {
    id: 'arcade',
    name: 'Retro Terminal',
    description: 'Tall 8-bit dungeon console type',
    sampleText: 'A Blade of Ash & Gold',
    sansStack: '"VT323", "Pixelify Sans", monospace',
    serifStack: '"Silkscreen", "VT323", monospace',
    displayStack: '"Silkscreen", "VT323", monospace',
    monoStack: '"VT323", "JetBrains Mono", monospace',
    pixelSmoothing: true,
  },
];

export const FONT_PRESET_MAP: Record<FontPresetId, FontPresetDefinition> = FONT_PRESETS.reduce(
  (acc, preset) => {
    acc[preset.id] = preset;
    return acc;
  },
  {} as Record<FontPresetId, FontPresetDefinition>
);

export function resolveFontPreset(id?: string | null): FontPresetDefinition {
  if (id && id in FONT_PRESET_MAP) {
    return FONT_PRESET_MAP[id as FontPresetId];
  }
  return FONT_PRESET_MAP[DEFAULT_FONT_PRESET];
}

export function applyFontPresetToDocument(id?: FontPresetId | string | null): FontPresetDefinition {
  const preset = resolveFontPreset(id);
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.dataset.fontPreset = preset.id;
    root.style.setProperty('--font-ui-sans', preset.sansStack);
    root.style.setProperty('--font-ui-serif', preset.serifStack);
    root.style.setProperty('--font-ui-display', preset.displayStack);
    root.style.setProperty('--font-ui-mono', preset.monoStack);
  }
  return preset;
}
