import { AmbientCadence, AmbientSoundCueId, CustomAudioAsset, EnvironmentThemeId } from '../types';
import {
  AMBIENT_CUE_LIBRARY,
  AmbientCuePresetId,
  CADENCE_INTERVALS_MS,
  getDefaultCueForTheme,
  resolveSpellSoundKey,
} from './ambientAudioConfig';
import {
  AUDIO_ASSET_MANIFEST,
  AudioAssetCategory,
  AudioAssetLoadStatus,
  AudioAssetPreloader,
  AudioManifestEntry,
  AudioManifestOverallStatus,
  AudioPreloadOptions,
  AudioPreloadReport,
  PreloadedAudioAsset,
  audioAssetPreloader,
} from './audioManifest';

export {
  AUDIO_ASSET_MANIFEST,
  AudioAssetPreloader,
  audioAssetPreloader,
};
export type {
  AudioAssetCategory,
  AudioAssetLoadStatus,
  AudioManifestEntry,
  AudioManifestOverallStatus,
  AudioPreloadOptions,
  AudioPreloadReport,
  PreloadedAudioAsset,
};

export type UiSoundKey =
  | 'click'
  | 'success'
  | 'error'
  | 'reset'
  | 'clash'
  | 'hurt'
  | 'equip'
  | 'miss';

type NoiseColor = 'pink' | 'brown' | 'white';

export interface AmbientPlaybackTarget {
  themeId: EnvironmentThemeId;
  cueId: AmbientCuePresetId;
  cadence: AmbientCadence;
  volume: number;
}

class AudioService {
  private audioContext: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private ambientBusGain: GainNode | null = null;
  private noiseBuffers: Partial<Record<NoiseColor, AudioBuffer>> = {};

  private isMuted: boolean = false;
  private masterVolume: number = 0.85; // 0..1
  private sfxVolume: number = 0.8; // 0..1
  private ambientVolume: number = 0.7; // 0..1
  private isSfxMuted: boolean = false;
  private isAmbientMuted: boolean = false;
  private ambientCadenceOverride: 'auto' | AmbientCadence = 'auto';
  private combatDuckingEnabled: boolean = true;
  private isCombatDucked: boolean = false;
  private targetAmbient: AmbientPlaybackTarget | null = null;
  private ambientTimerId: number | null = null;
  private isAmbientSuppressed: boolean = false;
  private unlockListenersBound: boolean = false;
  private customAudioAssets: CustomAudioAsset[] = [];
  private activePreviewAudio: HTMLAudioElement | null = null;
  private decodedManifestBuffers: Map<string, AudioBuffer> = new Map();
  private decodingManifestIds: Set<string> = new Set();
  private unlockCallbacks: Set<(ctx: AudioContext) => void> = new Set();

  public getSharedAudioContext(): AudioContext | null {
    return this.getContext();
  }

  public onContextUnlocked(callback: (ctx: AudioContext) => void): () => void {
    this.unlockCallbacks.add(callback);
    this.bindUnlockListeners();
    if (this.audioContext && this.audioContext.state === 'running') {
      try {
        callback(this.audioContext);
      } catch {
        // Ignore subscriber error
      }
    }
    return () => {
      this.unlockCallbacks.delete(callback);
    };
  }

  private notifyContextUnlocked(ctx: AudioContext): void {
    this.warmDecodedSfxBuffers();
    this.unlockCallbacks.forEach((cb) => {
      try {
        cb(ctx);
      } catch {
        // Ignore subscriber error
      }
    });
  }

  public async unlockAudio(): Promise<boolean> {
    const ctx = this.getContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        return false;
      }
    }
    if (ctx.state === 'running') {
      this.notifyContextUnlocked(ctx);
      if (this.targetAmbient && this.targetAmbient.cueId !== 'silent' && this.ambientTimerId === null) {
        this.scheduleNextAmbientCue(true);
      }
      return true;
    }
    return false;
  }

  public getAudioDiagnostics(): {
    hasContext: boolean;
    contextState: string;
    isMuted: boolean;
    isSfxMuted: boolean;
    isAmbientMuted: boolean;
    isAmbientSuppressed: boolean;
    masterVolume: number;
    sfxVolume: number;
    ambientVolume: number;
    decodedSfxCount: number;
  } {
    return {
      hasContext: Boolean(this.audioContext),
      contextState: this.audioContext?.state || 'uninitialized',
      isMuted: this.isMuted,
      isSfxMuted: this.isSfxMuted,
      isAmbientMuted: this.isAmbientMuted,
      isAmbientSuppressed: this.isAmbientSuppressed,
      masterVolume: this.masterVolume,
      sfxVolume: this.sfxVolume,
      ambientVolume: this.ambientVolume,
      decodedSfxCount: this.decodedManifestBuffers.size,
    };
  }

  public async preloadManifest(options?: AudioPreloadOptions): Promise<AudioPreloadReport> {
    const report = await audioAssetPreloader.preloadAll(options);
    this.warmDecodedSfxBuffers();
    return report;
  }

  public preloadAsset(id: string): Promise<PreloadedAudioAsset | null> {
    return audioAssetPreloader.preloadAsset(id);
  }

  public registerManifestEntry(entry: AudioManifestEntry): void {
    audioAssetPreloader.registerEntry(entry);
  }

  public getPreloadedAudioUrl(id: string): string | null {
    return audioAssetPreloader.getResolvedUrl(id);
  }

  public getManifestReport(): AudioPreloadReport {
    return audioAssetPreloader.getReport();
  }

  public subscribeManifest(listener: (report: AudioPreloadReport) => void): () => void {
    return audioAssetPreloader.subscribe(listener);
  }

  private warmDecodedSfxBuffers(): void {
    const ctx = this.audioContext;
    if (!ctx) return;
    audioAssetPreloader.getManifestEntries().forEach((entry) => {
      if (entry.category === 'sfx') {
        this.ensureDecodedManifestBuffer(ctx, entry.id);
      }
    });
  }

  private ensureDecodedManifestBuffer(ctx: AudioContext, id: string): AudioBuffer | null {
    const cached = this.decodedManifestBuffers.get(id);
    if (cached) return cached;
    if (this.decodingManifestIds.has(id)) return null;

    const raw = audioAssetPreloader.getRawArrayBuffer(id);
    if (!raw || typeof ctx.decodeAudioData !== 'function') return null;

    this.decodingManifestIds.add(id);
    try {
      const cloned = raw.slice(0);
      ctx
        .decodeAudioData(cloned)
        .then((decoded) => {
          this.decodedManifestBuffers.set(id, decoded);
        })
        .catch(() => {
          // Keep synth fallback active if browser cannot decode buffer
        })
        .finally(() => {
          this.decodingManifestIds.delete(id);
        });
    } catch {
      this.decodingManifestIds.delete(id);
    }
    return null;
  }

  private playDecodedManifestBuffer(ctx: AudioContext, buffer: AudioBuffer, volume: number): boolean {
    try {
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(Math.max(0.01, Math.min(1, volume)), ctx.currentTime);
      source.connect(gain);
      gain.connect(this.getOutputNode(ctx));
      source.start(ctx.currentTime);
      return true;
    } catch {
      return false;
    }
  }

  public setCustomAudioAssets(list: CustomAudioAsset[] = []): void {
    this.customAudioAssets = Array.isArray(list) ? [...list] : [];
    this.customAudioAssets.forEach((asset) => {
      if (asset.slotKey && asset.dataUrl) {
        audioAssetPreloader.registerEntry({
          id: `custom_${asset.slotKey.toLowerCase().trim()}`,
          url: asset.dataUrl,
          category: 'sfx',
          preload: 'lazy',
        });
      }
    });
  }

  public getCustomAudioAssets(): CustomAudioAsset[] {
    return this.customAudioAssets;
  }

  private findCustomAudioForSlot(slotKey: string): CustomAudioAsset | null {
    if (!slotKey || this.customAudioAssets.length === 0) return null;
    const normalized = slotKey.toLowerCase().trim();
    return (
      this.customAudioAssets.find(
        (a) => a.slotKey && a.slotKey.toLowerCase().trim() === normalized && a.dataUrl
      ) || null
    );
  }

  private playCustomAudioClip(dataUrl: string, volume: number): boolean {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return false;
    try {
      const clip = new Audio(dataUrl);
      clip.volume = Math.max(0, Math.min(1, volume * this.masterVolume));
      const playPromise = clip.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {});
      }
      return true;
    } catch {
      return false;
    }
  }

  public previewAudioDataUrl(dataUrl: string, volume = 0.85): void {
    this.stopPreviewAudio();
    if (typeof window === 'undefined' || typeof Audio === 'undefined' || !dataUrl) return;
    try {
      const clip = new Audio(dataUrl);
      clip.volume = Math.max(0.05, Math.min(1, volume));
      this.activePreviewAudio = clip;
      clip.onended = () => {
        if (this.activePreviewAudio === clip) this.activePreviewAudio = null;
      };
      const playPromise = clip.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {});
      }
    } catch {
      // Ignore audio autoplay rejections in headless/restricted environments
    }
  }

  public stopPreviewAudio(): void {
    if (this.activePreviewAudio) {
      try {
        this.activePreviewAudio.pause();
        this.activePreviewAudio.currentTime = 0;
      } catch {
        // Ignore
      }
      this.activePreviewAudio = null;
    }
  }

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioContext) {
      const Ctx = window.AudioContext || (window as any).webkitAudioContext;
      if (!Ctx) return null;
      this.audioContext = new Ctx();

      this.compressor = this.audioContext.createDynamicsCompressor();
      this.compressor.threshold.value = -14;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 6;
      this.compressor.attack.value = 0.005;
      this.compressor.release.value = 0.12;

      this.masterGain = this.audioContext.createGain();
      this.masterGain.gain.value = this.getMasterGainTargetLevel();

      this.ambientBusGain = this.audioContext.createGain();
      this.ambientBusGain.gain.value = this.getAmbientBusTargetLevel();

      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.audioContext.destination);
      this.ambientBusGain.connect(this.compressor);
    }
    return this.audioContext;
  }

  private getMasterGainTargetLevel(): number {
    if (this.isMuted) return 0;
    return Math.max(0, Math.min(1, this.masterVolume));
  }

  private getAmbientBusTargetLevel(): number {
    if (this.isMuted || this.isAmbientMuted || this.isAmbientSuppressed || this.ambientVolume <= 0) return 0;
    const base = (this.targetAmbient?.volume ?? 0.65) * (this.ambientVolume / 0.7);
    const clampedBase = Math.max(0, Math.min(1.2, base));
    return this.isCombatDucked && this.combatDuckingEnabled ? clampedBase * 0.45 : clampedBase;
  }

  private getOutputNode(ctx: AudioContext): AudioNode {
    return this.compressor || ctx.destination;
  }

  private getAmbientBusNode(ctx: AudioContext): AudioNode {
    return this.ambientBusGain || this.getOutputNode(ctx);
  }

  private bindUnlockListeners(): void {
    if (this.unlockListenersBound || typeof window === 'undefined') return;
    this.unlockListenersBound = true;

    const handleUserGesture = () => {
      const ctx = this.getContext();
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        ctx
          .resume()
          .then(() => {
            this.notifyContextUnlocked(ctx);
            if (
              this.targetAmbient &&
              this.targetAmbient.cueId !== 'silent' &&
              this.ambientTimerId === null &&
              !this.isMuted &&
              !this.isAmbientMuted &&
              !this.isAmbientSuppressed
            ) {
              this.scheduleNextAmbientCue(true);
            }
          })
          .catch(() => {});
      } else if (ctx.state === 'running') {
        this.notifyContextUnlocked(ctx);
        if (
          this.targetAmbient &&
          this.targetAmbient.cueId !== 'silent' &&
          this.ambientTimerId === null &&
          !this.isMuted &&
          !this.isAmbientMuted &&
          !this.isAmbientSuppressed
        ) {
          this.scheduleNextAmbientCue(true);
        }
      }
    };

    const events = ['pointerdown', 'mousedown', 'click', 'keydown', 'touchstart', 'touchend'] as const;
    events.forEach((evt) => {
      window.addEventListener(evt, handleUserGesture, { capture: true, passive: true });
    });
  }

  private getNoiseBuffer(ctx: AudioContext, color: NoiseColor): AudioBuffer {
    const cached = this.noiseBuffers[color];
    if (cached && cached.sampleRate === ctx.sampleRate) {
      return cached;
    }

    const durationSec = 4;
    const length = ctx.sampleRate * durationSec;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    if (color === 'white') {
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * 0.65;
      }
    } else if (color === 'pink') {
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
        b6 = white * 0.115926;
      }
    } else {
      let lastOut = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.02 * white) / 1.02;
        data[i] = lastOut * 2.8;
      }
    }

    const fadeSamples = Math.floor(ctx.sampleRate * 0.15);
    for (let i = 0; i < fadeSamples; i++) {
      const t = i / fadeSamples;
      const tailIdx = length - fadeSamples + i;
      const blended = data[i] * t + data[tailIdx] * (1 - t);
      data[i] = blended;
      data[tailIdx] = blended;
    }

    this.noiseBuffers[color] = buffer;
    return buffer;
  }

  private playTone(
    ctx: AudioContext,
    options: {
      type?: OscillatorType;
      startFreq: number;
      endFreq?: number;
      startTime?: number;
      duration: number;
      attack?: number;
      peakGain: number;
      filterType?: BiquadFilterType;
      filterFreq?: number;
      destination?: AudioNode;
    }
  ): void {
    const start = options.startTime ?? ctx.currentTime;
    const attack = options.attack ?? 0.008;
    const end = start + Math.max(0.03, options.duration);

    const osc = ctx.createOscillator();
    osc.type = options.type ?? 'sine';
    osc.frequency.setValueAtTime(Math.max(20, options.startFreq), start);
    if (options.endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, options.endFreq), end);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(options.peakGain, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);

    if (options.filterFreq) {
      const filter = ctx.createBiquadFilter();
      filter.type = options.filterType ?? 'lowpass';
      filter.frequency.setValueAtTime(options.filterFreq, start);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }

    gain.connect(options.destination || this.getOutputNode(ctx));
    osc.start(start);
    osc.stop(end + 0.02);
  }

  private playNoiseBurst(
    ctx: AudioContext,
    options: {
      color?: NoiseColor;
      filterType: BiquadFilterType;
      startFreq: number;
      endFreq?: number;
      q?: number;
      startTime?: number;
      duration: number;
      attack?: number;
      peakGain: number;
      destination?: AudioNode;
    }
  ): void {
    const start = options.startTime ?? ctx.currentTime;
    const attack = options.attack ?? 0.006;
    const end = start + Math.max(0.02, options.duration);

    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx, options.color ?? 'pink');
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = options.filterType;
    filter.Q.value = options.q ?? 1.2;
    filter.frequency.setValueAtTime(Math.max(40, options.startFreq), start);
    if (options.endFreq !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, options.endFreq), end);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(options.peakGain, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(options.destination || this.getOutputNode(ctx));

    const offset = Math.random() * 2.5;
    src.start(start, offset);
    src.stop(end + 0.02);
  }

  // Smooth bell-shaped organic breeze/wind swell (zero hard edges, returns cleanly to silence)
  private playNaturalWindSwell(
    ctx: AudioContext,
    dest: AudioNode,
    opts: {
      color: NoiseColor;
      lowHz: number;
      highHz: number;
      q: number;
      durationSec: number;
      peakGain: number;
    }
  ): void {
    const now = ctx.currentTime;
    const dur = opts.durationSec;
    const mid = now + dur * 0.42;
    const end = now + dur;

    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx, opts.color);
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = opts.q;
    filter.frequency.setValueAtTime(opts.lowHz, now);
    filter.frequency.exponentialRampToValueAtTime(opts.highHz, mid);
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, opts.lowHz * 0.85), end);

    const warmth = ctx.createBiquadFilter();
    warmth.type = 'lowpass';
    warmth.frequency.value = Math.min(3200, opts.highHz * 2.1);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(opts.peakGain, mid);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);

    src.connect(filter);
    filter.connect(warmth);
    warmth.connect(gain);
    gain.connect(dest);

    src.start(now, Math.random() * 2.8);
    src.stop(end + 0.05);
  }

  // --- REWORKED INTUITIVE SOUND EFFECTS ---

  private synthesizeSoundEffect(key: string, volume: number): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const v = Math.max(0.05, Math.min(1, volume));

    switch (key) {
      case 'click': {
        this.playNoiseBurst(ctx, {
          color: 'white',
          filterType: 'bandpass',
          startFreq: 1900,
          endFreq: 1200,
          q: 2.2,
          startTime: now,
          duration: 0.026,
          attack: 0.002,
          peakGain: v * 0.22,
        });
        this.playTone(ctx, {
          type: 'triangle',
          startFreq: 520,
          endFreq: 260,
          startTime: now,
          duration: 0.036,
          attack: 0.003,
          peakGain: v * 0.18,
          filterFreq: 1400,
        });
        break;
      }

      case 'success': {
        const notes = [523.25, 659.25, 783.99];
        notes.forEach((freq, idx) => {
          const t = now + idx * 0.065;
          this.playTone(ctx, {
            type: 'triangle',
            startFreq: freq,
            endFreq: freq * 1.005,
            startTime: t,
            duration: 0.28,
            attack: 0.01,
            peakGain: v * 0.22,
            filterFreq: 2600,
          });
        });
        break;
      }

      case 'error': {
        this.playTone(ctx, {
          type: 'triangle',
          startFreq: 185,
          endFreq: 135,
          startTime: now,
          duration: 0.11,
          attack: 0.006,
          peakGain: v * 0.28,
          filterFreq: 420,
        });
        this.playTone(ctx, {
          type: 'triangle',
          startFreq: 140,
          endFreq: 95,
          startTime: now + 0.09,
          duration: 0.15,
          attack: 0.006,
          peakGain: v * 0.26,
          filterFreq: 360,
        });
        break;
      }

      case 'reset': {
        [0, 0.042, 0.085].forEach((offset, idx) => {
          this.playNoiseBurst(ctx, {
            color: 'pink',
            filterType: 'bandpass',
            startFreq: 1100 + idx * 350,
            endFreq: 2400 + idx * 300,
            q: 1.8,
            startTime: now + offset,
            duration: 0.055,
            attack: 0.004,
            peakGain: v * 0.28,
          });
        });
        break;
      }

      case 'equip': {
        this.playNoiseBurst(ctx, {
          color: 'brown',
          filterType: 'lowpass',
          startFreq: 550,
          endFreq: 220,
          startTime: now,
          duration: 0.065,
          attack: 0.004,
          peakGain: v * 0.35,
        });
        this.playTone(ctx, {
          type: 'triangle',
          startFreq: 880,
          endFreq: 740,
          startTime: now + 0.02,
          duration: 0.09,
          attack: 0.003,
          peakGain: v * 0.2,
          filterFreq: 2200,
        });
        this.playTone(ctx, {
          type: 'sine',
          startFreq: 1320,
          startTime: now + 0.035,
          duration: 0.12,
          attack: 0.004,
          peakGain: v * 0.14,
        });
        break;
      }

      case 'clash': {
        this.playNoiseBurst(ctx, {
          color: 'white',
          filterType: 'bandpass',
          startFreq: 3600,
          endFreq: 950,
          q: 1.4,
          startTime: now,
          duration: 0.11,
          attack: 0.003,
          peakGain: v * 0.38,
        });
        this.playTone(ctx, {
          type: 'triangle',
          startFreq: 1040,
          endFreq: 820,
          startTime: now,
          duration: 0.14,
          attack: 0.003,
          peakGain: v * 0.2,
        });
        this.playTone(ctx, {
          type: 'sine',
          startFreq: 145,
          endFreq: 46,
          startTime: now,
          duration: 0.17,
          attack: 0.004,
          peakGain: v * 0.45,
        });
        break;
      }

      case 'hurt': {
        this.playTone(ctx, {
          type: 'sine',
          startFreq: 120,
          endFreq: 38,
          startTime: now,
          duration: 0.2,
          attack: 0.004,
          peakGain: v * 0.55,
        });
        this.playNoiseBurst(ctx, {
          color: 'brown',
          filterType: 'lowpass',
          startFreq: 680,
          endFreq: 150,
          q: 0.9,
          startTime: now,
          duration: 0.16,
          attack: 0.004,
          peakGain: v * 0.4,
        });
        break;
      }

      case 'miss': {
        this.playNoiseBurst(ctx, {
          color: 'pink',
          filterType: 'bandpass',
          startFreq: 420,
          endFreq: 1450,
          q: 1.9,
          startTime: now,
          duration: 0.11,
          attack: 0.025,
          peakGain: v * 0.32,
        });
        this.playNoiseBurst(ctx, {
          color: 'pink',
          filterType: 'bandpass',
          startFreq: 1450,
          endFreq: 320,
          q: 1.6,
          startTime: now + 0.09,
          duration: 0.14,
          attack: 0.015,
          peakGain: v * 0.26,
        });
        break;
      }

      case 'fire': {
        this.playNoiseBurst(ctx, {
          color: 'brown',
          filterType: 'lowpass',
          startFreq: 260,
          endFreq: 1200,
          q: 1.2,
          startTime: now,
          duration: 0.22,
          attack: 0.02,
          peakGain: v * 0.48,
        });
        this.playNoiseBurst(ctx, {
          color: 'pink',
          filterType: 'bandpass',
          startFreq: 1100,
          endFreq: 280,
          q: 1.4,
          startTime: now + 0.14,
          duration: 0.36,
          attack: 0.02,
          peakGain: v * 0.34,
        });
        break;
      }

      case 'ice': {
        this.playNoiseBurst(ctx, {
          color: 'white',
          filterType: 'highpass',
          startFreq: 2800,
          endFreq: 4200,
          startTime: now,
          duration: 0.18,
          attack: 0.005,
          peakGain: v * 0.2,
        });
        [1567.98, 2093.0, 2637.02].forEach((freq, i) => {
          this.playTone(ctx, {
            type: 'sine',
            startFreq: freq,
            endFreq: freq * 0.99,
            startTime: now + i * 0.03,
            duration: 0.32,
            attack: 0.005,
            peakGain: v * 0.15,
          });
        });
        break;
      }

      case 'lightning': {
        [0, 0.035, 0.075].forEach((offset, i) => {
          this.playNoiseBurst(ctx, {
            color: 'white',
            filterType: 'bandpass',
            startFreq: 3200 - i * 450,
            endFreq: 1400,
            q: 2.5,
            startTime: now + offset,
            duration: 0.045,
            attack: 0.002,
            peakGain: v * 0.42,
          });
        });
        this.playNoiseBurst(ctx, {
          color: 'brown',
          filterType: 'lowpass',
          startFreq: 260,
          endFreq: 75,
          startTime: now + 0.05,
          duration: 0.45,
          attack: 0.02,
          peakGain: v * 0.46,
        });
        break;
      }

      case 'heal': {
        [392.0, 493.88, 587.33, 783.99].forEach((freq, i) => {
          this.playTone(ctx, {
            type: 'sine',
            startFreq: freq,
            endFreq: freq * 1.006,
            startTime: now + i * 0.06,
            duration: 0.42,
            attack: 0.02,
            peakGain: v * 0.18,
          });
        });
        break;
      }

      case 'shield': {
        this.playTone(ctx, {
          type: 'sine',
          startFreq: 165,
          endFreq: 110,
          startTime: now,
          duration: 0.24,
          attack: 0.01,
          peakGain: v * 0.32,
        });
        [523.25, 783.99].forEach((freq) => {
          this.playTone(ctx, {
            type: 'triangle',
            startFreq: freq,
            startTime: now + 0.02,
            duration: 0.34,
            attack: 0.012,
            peakGain: v * 0.16,
            filterFreq: 1800,
          });
        });
        break;
      }

      case 'buff': {
        [293.66, 440.0, 587.33].forEach((freq, i) => {
          this.playTone(ctx, {
            type: 'triangle',
            startFreq: freq * 0.96,
            endFreq: freq,
            startTime: now + i * 0.04,
            duration: 0.36,
            attack: 0.04,
            peakGain: v * 0.17,
            filterFreq: 1600,
          });
        });
        break;
      }

      case 'poison': {
        this.playNoiseBurst(ctx, {
          color: 'pink',
          filterType: 'bandpass',
          startFreq: 1400,
          endFreq: 600,
          q: 3.0,
          startTime: now,
          duration: 0.28,
          attack: 0.015,
          peakGain: v * 0.26,
        });
        this.playTone(ctx, {
          type: 'sine',
          startFreq: 340,
          endFreq: 210,
          startTime: now + 0.04,
          duration: 0.22,
          attack: 0.01,
          peakGain: v * 0.16,
        });
        break;
      }

      case 'curse': {
        this.playTone(ctx, {
          type: 'sine',
          startFreq: 311.13,
          endFreq: 207.65,
          startTime: now,
          duration: 0.42,
          attack: 0.03,
          peakGain: v * 0.22,
        });
        this.playTone(ctx, {
          type: 'triangle',
          startFreq: 220.0,
          endFreq: 146.83,
          startTime: now + 0.04,
          duration: 0.4,
          attack: 0.03,
          peakGain: v * 0.16,
          filterFreq: 680,
        });
        break;
      }

      case 'teleport':
      case 'arcane':
      default: {
        this.playNoiseBurst(ctx, {
          color: 'pink',
          filterType: 'bandpass',
          startFreq: 320,
          endFreq: 1650,
          q: 2.4,
          startTime: now,
          duration: 0.24,
          attack: 0.02,
          peakGain: v * 0.24,
        });
        this.playTone(ctx, {
          type: 'sine',
          startFreq: 659.25,
          endFreq: 987.77,
          startTime: now + 0.02,
          duration: 0.25,
          attack: 0.015,
          peakGain: v * 0.18,
        });
        break;
      }
    }
  }

  // --- EPISODIC NATURAL SOUNDSCAPE CUES (COMES & GOES ORGANICALLY; NO SYNTHETIC DRONE) ---

  private triggerNaturalAmbientCue(ctx: AudioContext, cueId: AmbientCuePresetId, volumeScale = 1): void {
    if (cueId === 'silent') return;
    const customAmbient = this.findCustomAudioForSlot(cueId);
    if (customAmbient && this.playCustomAudioClip(customAmbient.dataUrl, this.ambientVolume * volumeScale)) {
      return;
    }
    const dest = this.getAmbientBusNode(ctx);
    const now = ctx.currentTime;
    const scale = Math.max(0.1, Math.min(1.3, volumeScale));

    switch (cueId) {
      case 'woodland_breeze': {
        // Alternates naturally between soft rustling canopy breeze and distant woodland birds
        const roll = Math.random();
        if (roll < 0.55) {
          this.playNaturalWindSwell(ctx, dest, {
            color: 'pink',
            lowHz: 340,
            highHz: 880,
            q: 1.4,
            durationSec: 2.8 + Math.random() * 1.4,
            peakGain: 0.11 * scale,
          });
        } else {
          // Distant warm-filtered woodland bird phrase (2 or 3 soft notes)
          const phraseLen = Math.random() > 0.45 ? 3 : 2;
          const base = 1650 + Math.random() * 550;
          for (let i = 0; i < phraseLen; i++) {
            const t = now + i * (0.14 + Math.random() * 0.05);
            const startF = base + (i % 2 === 1 ? 260 : 0);
            this.playTone(ctx, {
              type: 'sine',
              startFreq: startF,
              endFreq: startF * (1.12 + Math.random() * 0.08),
              startTime: t,
              duration: 0.095,
              attack: 0.018,
              peakGain: 0.042 * scale,
              filterType: 'lowpass',
              filterFreq: 2600,
              destination: dest,
            });
          }
        }
        break;
      }

      case 'cavern_drips': {
        // Echoing water droplets inside damp stone walls (main drip + 3 decaying echo taps)
        if (Math.random() < 0.72) {
          const basePitch = 690 + Math.random() * 380;
          [
            { delay: 0, gain: 0.085, lpf: 2400 },
            { delay: 0.15, gain: 0.042, lpf: 1700 },
            { delay: 0.34, gain: 0.02, lpf: 1200 },
            { delay: 0.58, gain: 0.009, lpf: 850 },
          ].forEach((tap) => {
            this.playTone(ctx, {
              type: 'sine',
              startFreq: basePitch,
              endFreq: basePitch * 1.42,
              startTime: now + tap.delay,
              duration: 0.11,
              attack: 0.005,
              peakGain: tap.gain * scale,
              filterType: 'lowpass',
              filterFreq: tap.lpf,
              destination: dest,
            });
          });
        } else {
          // Brief distant cavern draft sigh
          this.playNaturalWindSwell(ctx, dest, {
            color: 'brown',
            lowHz: 110,
            highHz: 260,
            q: 2.1,
            durationSec: 3.1,
            peakGain: 0.13 * scale,
          });
        }
        break;
      }

      case 'castle_echoes': {
        if (Math.random() < 0.65) {
          // Soft corridor draft past stone arches
          this.playNaturalWindSwell(ctx, dest, {
            color: 'brown',
            lowHz: 170,
            highHz: 420,
            q: 1.8,
            durationSec: 3.2 + Math.random() * 1.0,
            peakGain: 0.1 * scale,
          });
        } else {
          // Distant muffled chapel chime resonance (soft warm harmonic decay)
          const notes = [392.0, 523.25, 440.0];
          const freq = notes[Math.floor(Math.random() * notes.length)];
          this.playTone(ctx, {
            type: 'sine',
            startFreq: freq,
            endFreq: freq * 0.996,
            startTime: now,
            duration: 1.8,
            attack: 0.06,
            peakGain: 0.045 * scale,
            filterType: 'lowpass',
            filterFreq: 1100,
            destination: dest,
          });
        }
        break;
      }

      case 'hearth_fire': {
        // Warm campfire / inn hearth: soft ember whoosh + small cluster of natural wood crackle pops
        this.playNaturalWindSwell(ctx, dest, {
          color: 'brown',
          lowHz: 140,
          highHz: 360,
          q: 1.0,
          durationSec: 2.0,
          peakGain: 0.095 * scale,
        });
        const pops = 3 + Math.floor(Math.random() * 4);
        for (let i = 0; i < pops; i++) {
          const offset = 0.15 + Math.random() * 1.4;
          this.playNoiseBurst(ctx, {
            color: 'white',
            filterType: 'bandpass',
            startFreq: 1900 + Math.random() * 1800,
            endFreq: 900,
            q: 2.8,
            startTime: now + offset,
            duration: 0.025 + Math.random() * 0.02,
            attack: 0.002,
            peakGain: (0.045 + Math.random() * 0.045) * scale,
            destination: dest,
          });
        }
        break;
      }

      case 'arid_wind': {
        this.playNaturalWindSwell(ctx, dest, {
          color: 'pink',
          lowHz: 260,
          highHz: 940,
          q: 2.0,
          durationSec: 3.4 + Math.random() * 1.5,
          peakGain: 0.115 * scale,
        });
        break;
      }

      case 'alpine_gale': {
        this.playNaturalWindSwell(ctx, dest, {
          color: 'pink',
          lowHz: 220,
          highHz: 1150,
          q: 2.3,
          durationSec: 3.0 + Math.random() * 1.5,
          peakGain: 0.125 * scale,
        });
        break;
      }

      case 'marsh_night': {
        if (Math.random() < 0.55) {
          // Soft twilight cricket pulse burst (3 delicate pulses)
          for (let i = 0; i < 3; i++) {
            this.playNoiseBurst(ctx, {
              color: 'white',
              filterType: 'bandpass',
              startFreq: 3400,
              endFreq: 3100,
              q: 5.5,
              startTime: now + i * 0.11,
              duration: 0.055,
              attack: 0.008,
              peakGain: 0.045 * scale,
              destination: dest,
            });
          }
        } else {
          // Gentle distant marsh croak / water ripple
          [0, 0.22].forEach((offset) => {
            this.playTone(ctx, {
              type: 'triangle',
              startFreq: 185 + Math.random() * 35,
              endFreq: 135,
              startTime: now + offset,
              duration: 0.13,
              attack: 0.025,
              peakGain: 0.055 * scale,
              filterType: 'lowpass',
              filterFreq: 480,
              destination: dest,
            });
          });
        }
        break;
      }

      case 'arctic_wind': {
        this.playNaturalWindSwell(ctx, dest, {
          color: 'white',
          lowHz: 380,
          highHz: 1350,
          q: 2.6,
          durationSec: 3.2 + Math.random() * 1.4,
          peakGain: 0.08 * scale,
        });
        if (Math.random() < 0.4) {
          this.playTone(ctx, {
            type: 'sine',
            startFreq: 1174.66, // D6 frost shimmer
            endFreq: 1170,
            startTime: now + 0.5,
            duration: 1.1,
            attack: 0.08,
            peakGain: 0.024 * scale,
            destination: dest,
          });
        }
        break;
      }
    }
  }

  private clearAmbientTimer(): void {
    if (this.ambientTimerId !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.ambientTimerId);
      this.ambientTimerId = null;
    }
  }

  private scheduleNextAmbientCue(immediateFirst: boolean = false): void {
    this.clearAmbientTimer();
    if (
      typeof window === 'undefined' ||
      !this.targetAmbient ||
      this.targetAmbient.cueId === 'silent' ||
      this.isMuted ||
      this.isAmbientMuted ||
      this.isAmbientSuppressed ||
      this.ambientVolume <= 0
    ) {
      return;
    }

    const effectiveCadence: AmbientCadence =
      this.ambientCadenceOverride !== 'auto'
        ? this.ambientCadenceOverride
        : this.targetAmbient.cadence;
    const [minMs, maxMs] =
      CADENCE_INTERVALS_MS[effectiveCadence] || CADENCE_INTERVALS_MS.natural;
    const delay = immediateFirst
      ? 550 + Math.random() * 650
      : minMs + Math.random() * (maxMs - minMs);

    const scheduledTarget = this.targetAmbient;
    this.ambientTimerId = window.setTimeout(() => {
      this.ambientTimerId = null;
      if (this.targetAmbient !== scheduledTarget) return;
      const ctx = this.audioContext;
      if (
        ctx &&
        ctx.state === 'running' &&
        !this.isMuted &&
        !this.isAmbientMuted &&
        !this.isAmbientSuppressed &&
        this.ambientVolume > 0
      ) {
        this.triggerNaturalAmbientCue(ctx, scheduledTarget.cueId);
      }
      this.scheduleNextAmbientCue(false);
    }, delay);
  }

  // --- PUBLIC API ---

  public applySoundSettings(settings: {
    isMuted?: boolean;
    masterVolume?: number;
    sfxVolume?: number;
    ambientVolume?: number;
    isSfxMuted?: boolean;
    isAmbientMuted?: boolean;
    ambientCadence?: 'auto' | AmbientCadence;
    combatDucking?: boolean;
  }): void {
    const prevAmbientMuted = this.isAmbientMuted;
    const prevCadence = this.ambientCadenceOverride;

    if (typeof settings.masterVolume === 'number') {
      this.masterVolume = Math.max(0, Math.min(100, settings.masterVolume)) / 100;
    }
    if (typeof settings.sfxVolume === 'number') {
      this.sfxVolume = Math.max(0, Math.min(100, settings.sfxVolume)) / 100;
    }
    if (typeof settings.ambientVolume === 'number') {
      this.ambientVolume = Math.max(0, Math.min(100, settings.ambientVolume)) / 100;
    }
    if (typeof settings.isSfxMuted === 'boolean') {
      this.isSfxMuted = settings.isSfxMuted;
    }
    if (typeof settings.isAmbientMuted === 'boolean') {
      this.isAmbientMuted = settings.isAmbientMuted;
    }
    if (settings.ambientCadence) {
      this.ambientCadenceOverride = settings.ambientCadence;
    }
    if (typeof settings.combatDucking === 'boolean') {
      this.combatDuckingEnabled = settings.combatDucking;
    }
    if (typeof settings.isMuted === 'boolean') {
      this.setMuted(settings.isMuted);
    } else if (this.audioContext && this.masterGain) {
      const now = this.audioContext.currentTime;
      try {
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(this.getMasterGainTargetLevel(), now, 0.025);
      } catch {
        this.masterGain.gain.value = this.getMasterGainTargetLevel();
      }
    }

    if (this.audioContext && this.ambientBusGain) {
      const now = this.audioContext.currentTime;
      try {
        this.ambientBusGain.gain.cancelScheduledValues(now);
        this.ambientBusGain.gain.setTargetAtTime(this.getAmbientBusTargetLevel(), now, 0.05);
      } catch {
        this.ambientBusGain.gain.value = this.getAmbientBusTargetLevel();
      }
    }

    if (this.isAmbientMuted || this.isAmbientSuppressed || this.ambientVolume <= 0) {
      this.clearAmbientTimer();
    } else if (
      !this.isMuted &&
      (prevAmbientMuted !== this.isAmbientMuted ||
        prevCadence !== this.ambientCadenceOverride ||
        this.ambientTimerId === null)
    ) {
      this.scheduleNextAmbientCue(true);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.isMuted);
    return this.isMuted;
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    const ctx = this.audioContext;
    if (ctx && this.masterGain) {
      const now = ctx.currentTime;
      try {
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setValueAtTime(this.getMasterGainTargetLevel(), now);
      } catch {
        this.masterGain.gain.value = this.getMasterGainTargetLevel();
      }
    }
    if (ctx && this.ambientBusGain) {
      const now = ctx.currentTime;
      try {
        this.ambientBusGain.gain.cancelScheduledValues(now);
        this.ambientBusGain.gain.setValueAtTime(this.getAmbientBusTargetLevel(), now);
      } catch {
        this.ambientBusGain.gain.value = this.getAmbientBusTargetLevel();
      }
    }
    if (muted) {
      this.clearAmbientTimer();
    } else {
      if (ctx && ctx.state === 'suspended') {
        ctx
          .resume()
          .then(() => {
            this.notifyContextUnlocked(ctx);
            if (
              this.targetAmbient &&
              this.targetAmbient.cueId !== 'silent' &&
              !this.isAmbientMuted &&
              !this.isAmbientSuppressed
            ) {
              this.scheduleNextAmbientCue(true);
            }
          })
          .catch(() => {});
      } else if (
        this.targetAmbient &&
        this.targetAmbient.cueId !== 'silent' &&
        !this.isAmbientMuted &&
        !this.isAmbientSuppressed
      ) {
        this.scheduleNextAmbientCue(true);
      }
    }
  }

  public setAmbientPlayback(target: AmbientPlaybackTarget | null): void {
    const prev = this.targetAmbient;
    this.targetAmbient = target;

    if (!target || target.cueId === 'silent') {
      this.clearAmbientTimer();
      return;
    }

    if (this.ambientBusGain && this.audioContext) {
      this.ambientBusGain.gain.setTargetAtTime(
        this.getAmbientBusTargetLevel(),
        this.audioContext.currentTime,
        0.25
      );
    }

    this.bindUnlockListeners();
    const ctx = this.audioContext;
    if (!ctx || ctx.state !== 'running' || this.isMuted || this.isAmbientSuppressed) return;

    const changedCueOrCadence =
      !prev ||
      prev.cueId !== target.cueId ||
      prev.cadence !== target.cadence ||
      this.ambientTimerId === null;

    if (changedCueOrCadence) {
      this.scheduleNextAmbientCue(true);
    }
  }

  // Convenience wrapper preserving simple theme-only callers
  public setAmbientTheme(themeId: EnvironmentThemeId | null): void {
    if (!themeId) {
      this.setAmbientPlayback(null);
      return;
    }
    this.setAmbientPlayback({
      themeId,
      cueId: getDefaultCueForTheme(themeId),
      cadence: 'natural',
      volume: 0.65,
    });
  }

  public previewAmbientCue(
    cueOrAuto: AmbientSoundCueId | undefined,
    fallbackThemeId: EnvironmentThemeId = 'forest',
    volume: number = 0.75
  ): void {
    const cueId: AmbientCuePresetId =
      !cueOrAuto || cueOrAuto === 'auto'
        ? getDefaultCueForTheme(fallbackThemeId)
        : cueOrAuto in AMBIENT_CUE_LIBRARY
        ? (cueOrAuto as AmbientCuePresetId)
        : getDefaultCueForTheme(fallbackThemeId);

    if (cueId === 'silent') return;
    const ctx = this.getContext();
    if (!ctx) return;

    const playPreview = () => {
      if (this.ambientBusGain) {
        this.ambientBusGain.gain.setTargetAtTime(Math.max(0.1, Math.min(1, volume)), ctx.currentTime, 0.05);
      }
      this.triggerNaturalAmbientCue(ctx, cueId, 1.0);
    };

    if (ctx.state === 'suspended') {
      ctx.resume().then(playPreview).catch(() => {});
    } else {
      playPreview();
    }
  }

  public setCombatDucking(isCombatOpen: boolean): void {
    this.isCombatDucked = isCombatOpen;
    if (this.ambientBusGain && this.audioContext && this.audioContext.state === 'running') {
      const now = this.audioContext.currentTime;
      this.ambientBusGain.gain.setTargetAtTime(this.getAmbientBusTargetLevel(), now, 0.25);
    }
  }

  public getAmbientState(): {
    targetTheme: EnvironmentThemeId | null;
    activeCueId: AmbientCuePresetId | null;
    cadence: AmbientCadence | null;
    isMuted: boolean;
    label: string | null;
  } {
    const target = this.targetAmbient;
    return {
      targetTheme: target?.themeId || null,
      activeCueId: target?.cueId || null,
      cadence: target?.cadence || null,
      isMuted: this.isMuted,
      label: target ? AMBIENT_CUE_LIBRARY[target.cueId]?.label || null : null,
    };
  }

  public setAmbientSuppressed(suppressed: boolean): void {
    const next = Boolean(suppressed);
    this.isAmbientSuppressed = next;
    if (this.ambientBusGain && this.audioContext) {
      try {
        this.ambientBusGain.gain.setTargetAtTime(
          this.getAmbientBusTargetLevel(),
          this.audioContext.currentTime,
          0.12
        );
      } catch {
        // Ignore Web Audio ramp error if context closed
      }
    }
    if (next) {
      this.clearAmbientTimer();
    } else if (
      this.targetAmbient &&
      this.targetAmbient.cueId !== 'silent' &&
      this.audioContext &&
      this.audioContext.state === 'running' &&
      !this.isMuted &&
      !this.isAmbientMuted
    ) {
      this.scheduleNextAmbientCue(true);
    }
  }

  public stopAllAmbient(): void {
    this.targetAmbient = null;
    this.clearAmbientTimer();
  }

  public playUiSound(type: UiSoundKey): void {
    if (this.isMuted || this.isSfxMuted || this.sfxVolume <= 0) return;
    const ctx = this.getContext();
    if (!ctx) return;

    const customSfx = this.findCustomAudioForSlot(type);
    if (customSfx) {
      this.playCustomAudioClip(customSfx.dataUrl, this.sfxVolume);
      return;
    }

    const sfxScale = this.sfxVolume / 0.8;
    const manifestId = `sfx_${type}`;
    const trigger = () => {
      let vol = 0.55;
      if (type === 'error') vol = 0.45;
      if (type === 'clash') vol = 0.72;
      if (type === 'hurt') vol = 0.75;
      if (type === 'miss') vol = 0.5;
      const finalVol = Math.min(1, vol * sfxScale);

      const decoded = this.ensureDecodedManifestBuffer(ctx, manifestId);
      if (decoded && this.playDecodedManifestBuffer(ctx, decoded, finalVol)) {
        return;
      }
      this.synthesizeSoundEffect(type, finalVol);
    };

    if (ctx.state === 'suspended') {
      ctx
        .resume()
        .then(() => {
          this.notifyContextUnlocked(ctx);
          if (!this.isMuted && !this.isSfxMuted && this.sfxVolume > 0) {
            trigger();
            if (
              this.targetAmbient &&
              this.targetAmbient.cueId !== 'silent' &&
              this.ambientTimerId === null &&
              !this.isAmbientMuted &&
              !this.isAmbientSuppressed
            ) {
              this.scheduleNextAmbientCue(true);
            }
          }
        })
        .catch(() => {});
    } else {
      trigger();
    }
  }

  public playSpellSound(type: string): void {
    if (this.isMuted || this.isSfxMuted || this.sfxVolume <= 0) return;
    const ctx = this.getContext();
    if (!ctx) return;

    const soundKey = resolveSpellSoundKey(type);
    const customSpell = this.findCustomAudioForSlot(soundKey);
    if (customSpell) {
      this.playCustomAudioClip(customSpell.dataUrl, this.sfxVolume);
      return;
    }
    const sfxScale = this.sfxVolume / 0.8;
    const trigger = () => this.synthesizeSoundEffect(soundKey, Math.min(1, 0.65 * sfxScale));

    if (ctx.state === 'suspended') {
      ctx
        .resume()
        .then(() => {
          this.notifyContextUnlocked(ctx);
          if (!this.isMuted && !this.isSfxMuted && this.sfxVolume > 0) {
            trigger();
            if (
              this.targetAmbient &&
              this.targetAmbient.cueId !== 'silent' &&
              this.ambientTimerId === null &&
              !this.isAmbientMuted &&
              !this.isAmbientSuppressed
            ) {
              this.scheduleNextAmbientCue(true);
            }
          }
        })
        .catch(() => {});
    } else {
      trigger();
    }
  }
}

export const audioService = new AudioService();
