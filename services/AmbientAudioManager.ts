import { EnvironmentThemeId } from '../types';
import { resolveEnvironmentThemeId } from './backgroundService';
import { audioService } from './audioService';

export type AmbientGameState = EnvironmentThemeId | 'combat';

export interface AmbientSoundscapeSynthParams {
  noiseColor: 'brown' | 'pink' | 'white';
  filterType: BiquadFilterType;
  filterFreqHz: number;
  filterQ: number;
  lfoRateHz: number;
  lfoDepthHz: number;
  droneFreqsHz: number[];
  droneWave: OscillatorType;
  droneGain: number;
  noiseGain: number;
  pulseBpm?: number;
}

export interface AmbientSoundscapeLoopConfig {
  id: string;
  state: AmbientGameState;
  label: string;
  shortLabel: string;
  description: string;
  fadeSeconds: number;
  baseGain: number;
  synth: AmbientSoundscapeSynthParams;
}

export interface AmbientAudioSnapshot {
  enabled: boolean;
  suppressed: boolean;
  isPlaying: boolean;
  activeState: AmbientGameState | null;
  activeLoop: AmbientSoundscapeLoopConfig | null;
  effectiveVolume: number;
  isDucked: boolean;
}

export interface AmbientStateInput {
  isCombatOpen?: boolean;
  environmentTheme?: EnvironmentThemeId | string | null;
  backgroundImage?: string | null;
  locationType?: string | null;
  locationName?: string | null;
}

export const AMBIENT_SOUNDSCAPE_LOOPS: Record<AmbientGameState, AmbientSoundscapeLoopConfig> = {
  dungeon: {
    id: 'loop_dungeon_cavern',
    state: 'dungeon',
    label: 'Subterranean Cavern Loop',
    shortLabel: 'Dungeon',
    description: 'Deep echoing cavern resonance, low subterranean rumble, and damp stone air.',
    fadeSeconds: 0.9,
    baseGain: 0.24,
    synth: {
      noiseColor: 'brown',
      filterType: 'lowpass',
      filterFreqHz: 180,
      filterQ: 1.4,
      lfoRateHz: 0.08,
      lfoDepthHz: 40,
      droneFreqsHz: [55, 82.41, 110],
      droneWave: 'sine',
      droneGain: 0.2,
      noiseGain: 0.14,
    },
  },
  forest: {
    id: 'loop_forest_canopy',
    state: 'forest',
    label: 'Woodland Canopy Loop',
    shortLabel: 'Forest',
    description: 'Gentle leaf-rustling forest breeze with warm passing woodland air.',
    fadeSeconds: 0.9,
    baseGain: 0.22,
    synth: {
      noiseColor: 'pink',
      filterType: 'lowpass',
      filterFreqHz: 380,
      filterQ: 0.8,
      lfoRateHz: 0.12,
      lfoDepthHz: 110,
      droneFreqsHz: [146.83, 220, 293.66],
      droneWave: 'sine',
      droneGain: 0.14,
      noiseGain: 0.12,
    },
  },
  combat: {
    id: 'loop_combat_drums',
    state: 'combat',
    label: 'War Drums & Tension Loop',
    shortLabel: 'Combat',
    description: 'Rhythmic low war-drum pulse layered over a tense minor battle drone.',
    fadeSeconds: 0.45,
    baseGain: 0.28,
    synth: {
      noiseColor: 'brown',
      filterType: 'lowpass',
      filterFreqHz: 220,
      filterQ: 1.1,
      lfoRateHz: 0.28,
      lfoDepthHz: 55,
      droneFreqsHz: [73.42, 110, 146.83],
      droneWave: 'triangle',
      droneGain: 0.16,
      noiseGain: 0.09,
      pulseBpm: 92,
    },
  },
  town: {
    id: 'loop_town_hearth',
    state: 'town',
    label: 'Tavern Hearth & Dusk Loop',
    shortLabel: 'Town',
    description: 'Warm hearth embers, timber warmth, and calm twilight town air.',
    fadeSeconds: 0.9,
    baseGain: 0.22,
    synth: {
      noiseColor: 'brown',
      filterType: 'lowpass',
      filterFreqHz: 320,
      filterQ: 0.7,
      lfoRateHz: 0.1,
      lfoDepthHz: 60,
      droneFreqsHz: [130.81, 196, 261.63],
      droneWave: 'sine',
      droneGain: 0.16,
      noiseGain: 0.1,
    },
  },
  castle: {
    id: 'loop_castle_hall',
    state: 'castle',
    label: 'Stone Citadel Hall Loop',
    shortLabel: 'Castle',
    description: 'Hollow stone hall drafts and solemn cathedral resonance.',
    fadeSeconds: 0.95,
    baseGain: 0.22,
    synth: {
      noiseColor: 'brown',
      filterType: 'lowpass',
      filterFreqHz: 260,
      filterQ: 1.2,
      lfoRateHz: 0.09,
      lfoDepthHz: 55,
      droneFreqsHz: [98, 146.83, 196],
      droneWave: 'triangle',
      droneGain: 0.16,
      noiseGain: 0.11,
    },
  },
  desert: {
    id: 'loop_desert_dunes',
    state: 'desert',
    label: 'Arid Sand Wind Loop',
    shortLabel: 'Desert',
    description: 'Dry sweeping desert wind shifting across sunlit dunes.',
    fadeSeconds: 0.9,
    baseGain: 0.21,
    synth: {
      noiseColor: 'pink',
      filterType: 'bandpass',
      filterFreqHz: 540,
      filterQ: 1.1,
      lfoRateHz: 0.14,
      lfoDepthHz: 140,
      droneFreqsHz: [110, 164.81, 220],
      droneWave: 'sine',
      droneGain: 0.13,
      noiseGain: 0.13,
    },
  },
  mountain: {
    id: 'loop_mountain_ridge',
    state: 'mountain',
    label: 'Highland Ridge Gale Loop',
    shortLabel: 'Mountain',
    description: 'Crisp mountain ridge gusts whistling across rocky cliffs.',
    fadeSeconds: 0.9,
    baseGain: 0.21,
    synth: {
      noiseColor: 'pink',
      filterType: 'bandpass',
      filterFreqHz: 640,
      filterQ: 1.4,
      lfoRateHz: 0.15,
      lfoDepthHz: 160,
      droneFreqsHz: [146.83, 220],
      droneWave: 'sine',
      droneGain: 0.12,
      noiseGain: 0.13,
    },
  },
  swamp: {
    id: 'loop_swamp_marsh',
    state: 'swamp',
    label: 'Misty Marsh Night Loop',
    shortLabel: 'Swamp',
    description: 'Humid twilight bog ambience with thick low-mist resonance.',
    fadeSeconds: 0.95,
    baseGain: 0.22,
    synth: {
      noiseColor: 'brown',
      filterType: 'lowpass',
      filterFreqHz: 290,
      filterQ: 1.2,
      lfoRateHz: 0.1,
      lfoDepthHz: 70,
      droneFreqsHz: [65.41, 98, 130.81],
      droneWave: 'sine',
      droneGain: 0.15,
      noiseGain: 0.12,
    },
  },
  tundra: {
    id: 'loop_tundra_frost',
    state: 'tundra',
    label: 'Frozen Tundra Wind Loop',
    shortLabel: 'Tundra',
    description: 'Brisk glacial gusts sweeping over frozen plains.',
    fadeSeconds: 0.9,
    baseGain: 0.2,
    synth: {
      noiseColor: 'pink',
      filterType: 'bandpass',
      filterFreqHz: 720,
      filterQ: 1.3,
      lfoRateHz: 0.16,
      lfoDepthHz: 170,
      droneFreqsHz: [196, 293.66],
      droneWave: 'sine',
      droneGain: 0.12,
      noiseGain: 0.11,
    },
  },
};

export const getSoundscapeForState = (state: AmbientGameState): AmbientSoundscapeLoopConfig => {
  return AMBIENT_SOUNDSCAPE_LOOPS[state] || AMBIENT_SOUNDSCAPE_LOOPS.forest;
};

export const resolveAmbientGameState = (input: AmbientStateInput = {}): AmbientGameState => {
  if (input.isCombatOpen) {
    return 'combat';
  }
  const explicit = (input.environmentTheme || '').toString().trim().toLowerCase();
  if (explicit === 'combat') {
    return 'combat';
  }
  if (explicit in AMBIENT_SOUNDSCAPE_LOOPS) {
    return explicit as AmbientGameState;
  }

  const locationHint = `${input.locationName || ''} ${input.locationType || ''}`.trim();
  const themeId = resolveEnvironmentThemeId(
    input.environmentTheme as EnvironmentThemeId | undefined,
    input.backgroundImage || '',
    locationHint
  );
  return themeId in AMBIENT_SOUNDSCAPE_LOOPS ? themeId : 'forest';
};

interface ActiveLoopGraph {
  state: AmbientGameState;
  loopGain: GainNode;
  stopNodes: Array<() => void>;
  pulseTimerId: ReturnType<typeof setInterval> | null;
}

export class AmbientAudioManager {
  private enabled: boolean = true;
  private suppressed: boolean = false;
  private isMuted: boolean = false;
  private isAmbientMuted: boolean = false;
  private isCombatDucked: boolean = false;
  private combatDuckingEnabled: boolean = true;
  private masterVolume: number = 0.85;
  private ambientVolume: number = 0.7;
  private activeState: AmbientGameState | null = null;

  private audioContext: AudioContext | null = null;
  private busGain: GainNode | null = null;
  private activeGraph: ActiveLoopGraph | null = null;
  private unlockListenersBound: boolean = false;
  private noiseBufferCache: Partial<Record<'brown' | 'pink' | 'white', AudioBuffer>> = {};

  private syncDocumentAttributes(): void {
    if (typeof document === 'undefined' || !document.documentElement) return;
    document.documentElement.dataset.ambientEnvironments = this.enabled ? 'enabled' : 'disabled';
    document.documentElement.dataset.ambientSuppressed = this.suppressed ? 'true' : 'false';
    if (this.activeState) {
      document.documentElement.dataset.ambientState = this.activeState;
    } else {
      delete document.documentElement.dataset.ambientState;
    }
  }

  private getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;

    if (!this.audioContext) {
      try {
        const shared = audioService.getSharedAudioContext();
        if (shared) {
          this.audioContext = shared;
        } else {
          const AudioCtx =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
          if (!AudioCtx) return null;
          this.audioContext = new AudioCtx();
        }
        this.busGain = this.audioContext.createGain();
        this.busGain.gain.setValueAtTime(this.computeEffectiveGain(), this.audioContext.currentTime);
        this.busGain.connect(this.audioContext.destination);
      } catch {
        return null;
      }
    }
    return this.audioContext;
  }

  private bindUnlockListeners(): void {
    if (this.unlockListenersBound || typeof window === 'undefined') return;
    this.unlockListenersBound = true;

    const ensureRunningLoop = () => {
      if (!this.enabled || this.suppressed || !this.activeState || this.computeEffectiveGain() <= 0) {
        return;
      }
      const ctx = this.getAudioContext();
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        ctx
          .resume()
          .then(() => {
            if (
              this.enabled &&
              !this.suppressed &&
              this.activeState &&
              this.computeEffectiveGain() > 0 &&
              (!this.activeGraph || this.activeGraph.state !== this.activeState)
            ) {
              this.startLoopGraph(this.activeState);
            }
          })
          .catch(() => {});
      } else if (!this.activeGraph || this.activeGraph.state !== this.activeState) {
        this.startLoopGraph(this.activeState);
      }
    };

    audioService.onContextUnlocked(() => {
      ensureRunningLoop();
    });

    const events = ['pointerdown', 'mousedown', 'click', 'keydown', 'touchstart', 'touchend'] as const;
    events.forEach((evt) => {
      window.addEventListener(evt, ensureRunningLoop, { capture: true, passive: true });
    });
  }

  private getNoiseBuffer(ctx: AudioContext, color: 'brown' | 'pink' | 'white'): AudioBuffer {
    const cached = this.noiseBufferCache[color];
    if (cached && cached.sampleRate === ctx.sampleRate) {
      return cached;
    }

    const durationSec = 4;
    const length = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    let lastOut = 0;
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;

    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      if (color === 'white') {
        data[i] = white * 0.35;
      } else if (color === 'brown') {
        lastOut = (lastOut + 0.02 * white) / 1.02;
        data[i] = Math.max(-1, Math.min(1, lastOut * 3.2));
      } else {
        // Paul Kellet's pink noise approximation
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.09));
        b6 = white * 0.115926;
      }
    }

    // Apply short crossfade wrap at loop boundary to keep seamless looping click-free
    const fadeSamples = Math.min(2048, Math.floor(length / 10));
    for (let i = 0; i < fadeSamples; i++) {
      const t = i / fadeSamples;
      data[i] = data[i] * t + data[length - fadeSamples + i] * (1 - t);
    }

    this.noiseBufferCache[color] = buffer;
    return buffer;
  }

  private computeEffectiveGain(): number {
    if (!this.enabled || this.suppressed || this.isMuted || this.isAmbientMuted) {
      return 0;
    }
    const base = this.masterVolume * this.ambientVolume;
    const duckMultiplier =
      this.isCombatDucked && this.combatDuckingEnabled && this.activeState !== 'combat' ? 0.45 : 1;
    return Math.max(0, Math.min(1, base * duckMultiplier));
  }

  private applyBusGain(rampSeconds = 0.12): void {
    if (!this.audioContext || !this.busGain) return;
    const now = this.audioContext.currentTime;
    const target = this.computeEffectiveGain();
    try {
      this.busGain.gain.cancelScheduledValues(now);
      if (target <= 0) {
        this.busGain.gain.setTargetAtTime(0, now, 0.03);
      } else {
        this.busGain.gain.setTargetAtTime(target, now, Math.max(0.02, rampSeconds));
      }
    } catch {
      // Ignore Web Audio ramp exceptions if context closed
    }
  }

  private teardownGraph(graph: ActiveLoopGraph | null, fadeSeconds = 0.35): void {
    if (!graph) return;
    if (graph.pulseTimerId !== null) {
      clearInterval(graph.pulseTimerId);
      graph.pulseTimerId = null;
    }

    const ctx = this.audioContext;
    if (ctx && ctx.state === 'running' && fadeSeconds > 0) {
      const now = ctx.currentTime;
      try {
        graph.loopGain.gain.cancelScheduledValues(now);
        graph.loopGain.gain.setValueAtTime(graph.loopGain.gain.value, now);
        graph.loopGain.gain.linearRampToValueAtTime(0.0001, now + fadeSeconds);
      } catch {
        // Fallback to immediate stop below
      }
      setTimeout(() => {
        graph.stopNodes.forEach((stop) => {
          try {
            stop();
          } catch {
            // Node already stopped
          }
        });
        try {
          graph.loopGain.disconnect();
        } catch {
          // Already disconnected
        }
      }, Math.ceil(fadeSeconds * 1000) + 40);
    } else {
      graph.stopNodes.forEach((stop) => {
        try {
          stop();
        } catch {
          // Node already stopped
        }
      });
      try {
        graph.loopGain.disconnect();
      } catch {
        // Already disconnected
      }
    }
  }

  private startLoopGraph(state: AmbientGameState): void {
    if (!this.enabled || this.suppressed) return;
    const ctx = this.getAudioContext();
    if (!ctx || !this.busGain) return;
    if (ctx.state !== 'running') {
      this.bindUnlockListeners();
      return;
    }

    const config = getSoundscapeForState(state);

    if (this.activeGraph) {
      this.teardownGraph(this.activeGraph, Math.min(0.6, config.fadeSeconds));
      this.activeGraph = null;
    }

    const now = ctx.currentTime;
    const loopGain = ctx.createGain();
    loopGain.gain.setValueAtTime(0.0001, now);
    loopGain.gain.linearRampToValueAtTime(config.baseGain, now + config.fadeSeconds);
    loopGain.connect(this.busGain);

    const stopNodes: Array<() => void> = [];

    // 1. Filtered looping noise bed (wind / cavern air / hearth texture)
    const noiseSource = ctx.createBufferSource();
    noiseSource.buffer = this.getNoiseBuffer(ctx, config.synth.noiseColor);
    noiseSource.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = config.synth.filterType;
    filter.frequency.setValueAtTime(config.synth.filterFreqHz, now);
    filter.Q.setValueAtTime(config.synth.filterQ, now);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(config.synth.noiseGain, now);

    // Slow LFO sweeping filter cutoff for organic movement
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(config.synth.lfoRateHz, now);

    const lfoGain = ctx.createGain();
    lfoGain.gain.setValueAtTime(config.synth.lfoDepthHz, now);

    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    noiseSource.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(loopGain);

    noiseSource.start(now);
    lfo.start(now);
    stopNodes.push(() => noiseSource.stop());
    stopNodes.push(() => lfo.stop());

    // 2. Subtle atmospheric harmonic drone
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.setValueAtTime(340, now);
    droneFilter.connect(loopGain);

    const perOscGain = config.synth.droneGain / Math.max(1, config.synth.droneFreqsHz.length);
    config.synth.droneFreqsHz.forEach((freq) => {
      const osc = ctx.createOscillator();
      osc.type = config.synth.droneWave;
      osc.frequency.setValueAtTime(freq, now);

      const g = ctx.createGain();
      g.gain.setValueAtTime(perOscGain, now);

      osc.connect(g);
      g.connect(droneFilter);
      osc.start(now);
      stopNodes.push(() => osc.stop());
    });

    // 3. Optional rhythmic combat war-drum pulse
    let pulseTimerId: ReturnType<typeof setInterval> | null = null;
    if (config.synth.pulseBpm && config.synth.pulseBpm > 0) {
      const beatMs = Math.round((60 / config.synth.pulseBpm) * 1000);
      let beatIndex = 0;
      const triggerDrumBeat = () => {
        if (!this.enabled || !this.audioContext || this.audioContext.state !== 'running') return;
        const t = this.audioContext.currentTime;
        const accent = beatIndex % 4 === 0 ? 1 : beatIndex % 2 === 0 ? 0.65 : 0.4;
        beatIndex++;

        const osc = this.audioContext.createOscillator();
        const env = this.audioContext.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(accent >= 1 ? 92 : 76, t);
        osc.frequency.exponentialRampToValueAtTime(38, t + 0.22);

        env.gain.setValueAtTime(0.0001, t);
        env.gain.linearRampToValueAtTime(0.24 * accent, t + 0.015);
        env.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);

        osc.connect(env);
        env.connect(loopGain);
        osc.start(t);
        osc.stop(t + 0.3);
      };

      triggerDrumBeat();
      pulseTimerId = setInterval(triggerDrumBeat, beatMs);
    }

    this.activeGraph = {
      state,
      loopGain,
      stopNodes,
      pulseTimerId,
    };
  }

  // --- PUBLIC API ---

  public setSuppressed(suppressed: boolean): void {
    const next = Boolean(suppressed);
    const changed = this.suppressed !== next;
    this.suppressed = next;
    this.syncDocumentAttributes();

    if (next) {
      if (this.activeGraph) {
        this.teardownGraph(this.activeGraph, 0.25);
        this.activeGraph = null;
      }
      this.applyBusGain(0.08);
      return;
    }

    this.applyBusGain(0.18);
    if (
      this.enabled &&
      this.activeState &&
      (changed || !this.activeGraph || this.activeGraph.state !== this.activeState)
    ) {
      this.bindUnlockListeners();
      this.startLoopGraph(this.activeState);
    }
  }

  public isSuppressed(): boolean {
    return this.suppressed;
  }

  public setEnabled(enabled: boolean): void {
    const next = Boolean(enabled);
    const changed = this.enabled !== next;
    this.enabled = next;
    this.syncDocumentAttributes();

    if (!next || this.suppressed) {
      if (this.activeGraph) {
        this.teardownGraph(this.activeGraph, 0.25);
        this.activeGraph = null;
      }
      this.applyBusGain(0.08);
      return;
    }

    this.applyBusGain(0.15);
    if (this.activeState && (changed || !this.activeGraph || this.activeGraph.state !== this.activeState)) {
      this.bindUnlockListeners();
      this.startLoopGraph(this.activeState);
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setGameState(state: AmbientGameState): AmbientSoundscapeLoopConfig {
    const normalized: AmbientGameState = state in AMBIENT_SOUNDSCAPE_LOOPS ? state : 'forest';
    const loop = getSoundscapeForState(normalized);
    const stateChanged = this.activeState !== normalized;
    this.activeState = normalized;
    this.syncDocumentAttributes();

    if (!this.enabled || this.suppressed) {
      if (this.activeGraph) {
        this.teardownGraph(this.activeGraph, 0.2);
        this.activeGraph = null;
      }
      return loop;
    }

    this.applyBusGain(0.2);
    if (stateChanged || !this.activeGraph || this.activeGraph.state !== normalized) {
      this.bindUnlockListeners();
      this.startLoopGraph(normalized);
    }
    return loop;
  }

  public syncAudioSettings(settings: {
    ambientEnvironmentsEnabled?: boolean;
    isMuted?: boolean;
    isAmbientMuted?: boolean;
    masterVolume?: number;
    ambientVolume?: number;
    combatDucking?: boolean;
    isCombatOpen?: boolean;
  }): void {
    if (typeof settings.masterVolume === 'number') {
      this.masterVolume = Math.max(0, Math.min(100, settings.masterVolume)) / 100;
    }
    if (typeof settings.ambientVolume === 'number') {
      this.ambientVolume = Math.max(0, Math.min(100, settings.ambientVolume)) / 100;
    }
    if (typeof settings.isMuted === 'boolean') {
      this.isMuted = settings.isMuted;
    }
    if (typeof settings.isAmbientMuted === 'boolean') {
      this.isAmbientMuted = settings.isAmbientMuted;
    }
    if (typeof settings.combatDucking === 'boolean') {
      this.combatDuckingEnabled = settings.combatDucking;
    }
    if (typeof settings.isCombatOpen === 'boolean') {
      this.isCombatDucked = settings.isCombatOpen;
    }
    if (typeof settings.ambientEnvironmentsEnabled === 'boolean') {
      this.setEnabled(settings.ambientEnvironmentsEnabled);
    } else {
      this.applyBusGain(0.08);
      if (
        this.enabled &&
        !this.suppressed &&
        this.activeState &&
        this.computeEffectiveGain() > 0 &&
        (!this.activeGraph || this.activeGraph.state !== this.activeState)
      ) {
        this.bindUnlockListeners();
        this.startLoopGraph(this.activeState);
      }
    }
  }

  public getActiveState(): AmbientGameState | null {
    return this.activeState;
  }

  public getActiveLoop(): AmbientSoundscapeLoopConfig | null {
    return this.activeState ? getSoundscapeForState(this.activeState) : null;
  }

  public getSnapshot(): AmbientAudioSnapshot {
    const effectiveVolume = this.computeEffectiveGain();
    return {
      enabled: this.enabled,
      suppressed: this.suppressed,
      isPlaying: Boolean(this.enabled && !this.suppressed && this.activeState && effectiveVolume > 0),
      activeState: this.activeState,
      activeLoop: this.getActiveLoop(),
      effectiveVolume,
      isDucked: Boolean(this.isCombatDucked && this.combatDuckingEnabled && this.activeState !== 'combat'),
    };
  }

  public stopAll(): void {
    if (this.activeGraph) {
      this.teardownGraph(this.activeGraph, 0.15);
      this.activeGraph = null;
    }
    this.activeState = null;
    this.syncDocumentAttributes();
  }
}

export const ambientAudioManager = new AmbientAudioManager();
