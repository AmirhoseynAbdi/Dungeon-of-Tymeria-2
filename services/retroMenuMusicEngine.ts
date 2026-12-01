import { bytesToDataUrl, encodePcmToWav } from './wavSynthService';
import { audioAssetPreloader } from './audioManifest';
import { audioService } from './audioService';

export type RetroMenuTrackId = 'sneaky_tavern';

export type MenuMusicStatus =
  | 'stopped'
  | 'waiting_for_interaction'
  | 'playing'
  | 'paused';

export interface RetroMenuTrackMeta {
  id: RetroMenuTrackId;
  label: string;
  shortLabel: string;
  description: string;
  bpm: number;
  bars: number;
}

export interface RetroMenuMusicSettings {
  isMuted?: boolean;
  isAmbientMuted?: boolean;
  ambientEnvironmentsEnabled?: boolean;
  masterVolume?: number;
  ambientVolume?: number;
}

export interface RetroMenuMusicSnapshot {
  status: MenuMusicStatus;
  trackId: RetroMenuTrackId;
  trackLabel: string;
  isMenuActive: boolean;
  isMuted: boolean;
  effectiveVolume: number;
  waitingForInteraction: boolean;
}

export interface HtmlAudioLike {
  src: string;
  loop: boolean;
  preload: string;
  volume: number;
  currentTime: number;
  paused: boolean;
  readyState?: number;
  duration?: number;
  error?: { code?: number; message?: string } | null;
  play: () => Promise<void> | void;
  pause: () => void;
  load?: () => void;
  addEventListener?: (
    type: string,
    listener: EventListenerOrEventListenerObject,
    options?: AddEventListenerOptions | boolean
  ) => void;
}

export interface EventTargetLike {
  addEventListener: (
    type: string,
    listener: EventListenerOrEventListenerObject,
    options?: AddEventListenerOptions | boolean
  ) => void;
  removeEventListener: (
    type: string,
    listener: EventListenerOrEventListenerObject,
    options?: EventListenerOptions | boolean
  ) => void;
}

export interface RetroMenuMusicEngineOptions {
  createAudio?: (src: string) => HtmlAudioLike;
  eventTarget?: EventTargetLike | null;
  sampleRate?: number;
}

export const RETRO_MENU_TRACK_URLS: Record<RetroMenuTrackId, string> = {
  sneaky_tavern: '/assets/audio/sneaky_tavern.wav',
};

export const RETRO_MENU_TRACKS: Record<RetroMenuTrackId, RetroMenuTrackMeta> = {
  sneaky_tavern: {
    id: 'sneaky_tavern',
    label: 'Moonlit Hearth (Calm Ambient)',
    shortLabel: 'Moonlit Hearth',
    description: 'Serene felt piano melody, delicate Celtic harp arpeggios, and warm breathing pads.',
    bpm: 68,
    bars: 8,
  },
};

const NOTE_SEMITONES: Record<string, number> = {
  C: 0,
  'C#': 1,
  Db: 1,
  D: 2,
  'D#': 3,
  Eb: 3,
  E: 4,
  F: 5,
  'F#': 6,
  Gb: 6,
  G: 7,
  'G#': 8,
  Ab: 8,
  A: 9,
  'A#': 10,
  Bb: 10,
  B: 11,
};

export function noteToFreq(note: string): number {
  const match = /^([A-G][#b]?)(-?\d)$/.exec(note.trim());
  if (!match) return 440;
  const [, pitch, octStr] = match;
  const semitone = NOTE_SEMITONES[pitch];
  const octave = Number(octStr);
  const midi = (octave + 1) * 12 + semitone;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Renders a soft acoustic felt-piano or Celtic harp voice directly into a mono PCM buffer,
 * wrapping seamlessly around the loop boundary so decay tails never clip or cut off.
 */
function renderCalmAcousticVoice(
  buf: Float32Array,
  sampleRate: number,
  opts: {
    startSec: number;
    durationSec: number;
    freq: number;
    gain: number;
    voice: 'felt_piano' | 'celtic_harp' | 'cello_bass';
  }
): void {
  const totalSamples = buf.length;
  const startIdx = Math.floor(opts.startSec * sampleRate);
  const length = Math.max(1, Math.floor(opts.durationSec * sampleRate));

  const attackSec =
    opts.voice === 'felt_piano' ? 0.022 : opts.voice === 'celtic_harp' ? 0.014 : 0.095;
  const decayRate =
    opts.voice === 'felt_piano' ? 1.45 : opts.voice === 'celtic_harp' ? 2.15 : 0.72;

  const omega = (2 * Math.PI * opts.freq) / sampleRate;
  const detuneOmega = (2 * Math.PI * (opts.freq * 1.0014)) / sampleRate;

  let phase = 0;
  let detunePhase = 0;

  for (let i = 0; i < length; i++) {
    const tSec = i / sampleRate;
    phase += omega;
    detunePhase += detuneOmega;

    // Smooth raised-cosine attack + gentle natural exponential decay + soft tail taper
    const attackEnv =
      tSec < attackSec ? 0.5 - 0.5 * Math.cos((Math.PI * tSec) / attackSec) : 1;
    const decayEnv = Math.exp(-Math.max(0, tSec - attackSec) * decayRate);
    const tailProgress = i / length;
    const tailFade = tailProgress > 0.85 ? (1 - tailProgress) / 0.15 : 1;
    const env = attackEnv * decayEnv * tailFade;

    let sample = 0;
    if (opts.voice === 'felt_piano') {
      // Soft felt-damped piano: warm fundamental + gentle 2nd harmonic bloom + whisper of 3rd
      const h2 = Math.sin(phase * 2) * 0.24 * Math.exp(-tSec * 2.8);
      const h3 = Math.sin(phase * 3) * 0.06 * Math.exp(-tSec * 5.2);
      const warmDouble = Math.sin(detunePhase) * 0.18;
      sample = Math.sin(phase) * 0.76 + warmDouble + h2 + h3;
    } else if (opts.voice === 'celtic_harp') {
      // Silky nylon-string Celtic harp pluck (pure harmonics, zero harsh buzz)
      const h2 = Math.sin(phase * 2) * 0.28 * Math.exp(-tSec * 3.6);
      const h3 = Math.sin(phase * 3) * 0.08 * Math.exp(-tSec * 6.5);
      sample = Math.sin(phase) * 0.78 + h2 + h3;
    } else {
      // Deep warm bowed cello / contrabass root
      const sub = Math.sin(phase) * 0.72 + Math.sin(detunePhase) * 0.18;
      const body = Math.sin(phase * 2) * 0.16 * Math.exp(-tSec * 1.1);
      sample = sub + body;
    }

    const idx = (startIdx + i) % totalSamples;
    buf[idx] += sample * env * opts.gain;
  }
}

/**
 * Renders a velvety, slow-breathing warm ambient pad chord with gentle organic detune.
 * Wraps cleanly around the loop boundary for seamless infinite ambience.
 */
function renderWarmPadVoice(
  buf: Float32Array,
  sampleRate: number,
  opts: {
    startSec: number;
    durationSec: number;
    freq: number;
    gain: number;
  }
): void {
  const totalSamples = buf.length;
  const startIdx = Math.floor(opts.startSec * sampleRate);
  const length = Math.max(1, Math.floor(opts.durationSec * sampleRate));

  const attackSec = Math.min(1.1, opts.durationSec * 0.28);
  const releaseSec = Math.min(1.3, opts.durationSec * 0.34);

  const omegaA = (2 * Math.PI * (opts.freq - 0.32)) / sampleRate;
  const omegaB = (2 * Math.PI * (opts.freq + 0.32)) / sampleRate;
  const lfoOmega = (2 * Math.PI * 0.19) / sampleRate;

  let phaseA = 0;
  let phaseB = 1.1;
  let lfoPhase = 0;

  for (let i = 0; i < length; i++) {
    const tSec = i / sampleRate;
    const remSec = opts.durationSec - tSec;
    phaseA += omegaA;
    phaseB += omegaB;
    lfoPhase += lfoOmega;

    let env = 1;
    if (tSec < attackSec) {
      env = 0.5 - 0.5 * Math.cos((Math.PI * tSec) / attackSec);
    } else if (remSec < releaseSec) {
      env = 0.5 - 0.5 * Math.cos((Math.PI * Math.max(0, remSec)) / releaseSec);
    }

    const breathe = 0.88 + 0.12 * Math.sin(lfoPhase);
    const tone =
      (Math.sin(phaseA) + Math.sin(phaseB)) * 0.45 +
      Math.sin(phaseA * 2) * 0.05;

    const idx = (startIdx + i) % totalSamples;
    buf[idx] += tone * env * breathe * opts.gain;
  }
}

/**
 * Applies a warm circular wrap-around hall reverb + gentle analog low-pass warmth filter
 * so the track floats softly in space and loops with zero seams or clicks.
 */
function applyWarmHallReverbAndFilter(buf: Float32Array, sampleRate: number): void {
  const n = buf.length;
  const wet = new Float32Array(n);

  // Prime-spaced warm hall reflection taps (seconds -> gain)
  const taps: ReadonlyArray<readonly [number, number]> = [
    [0.067, 0.24],
    [0.113, 0.20],
    [0.179, 0.17],
    [0.263, 0.14],
    [0.373, 0.11],
    [0.509, 0.08],
    [0.677, 0.055],
  ];

  for (let t = 0; t < taps.length; t++) {
    const delaySamples = Math.max(1, Math.floor(taps[t][0] * sampleRate));
    const tapGain = taps[t][1];
    for (let i = 0; i < n; i++) {
      const dst = (i + delaySamples) % n;
      wet[dst] += buf[i] * tapGain;
    }
  }

  // Soft 1-pole low-pass on the reverb tail (~1750 Hz) so reflections stay lush & silky
  const wetAlpha = Math.min(1, (2 * Math.PI * 1750) / sampleRate);
  let wetLp = 0;
  // Prime filter state from end of loop so loop start matches smoothly
  for (let i = Math.max(0, n - 512); i < n; i++) {
    wetLp += wetAlpha * (wet[i] - wetLp);
  }
  for (let i = 0; i < n; i++) {
    wetLp += wetAlpha * (wet[i] - wetLp);
    buf[i] = buf[i] * 0.78 + wetLp * 0.44;
  }

  // Gentle master warmth low-pass (~3100 Hz) to eliminate any brittle digital edge
  const masterAlpha = Math.min(1, (2 * Math.PI * 3100) / sampleRate);
  let masterLp = 0;
  for (let i = Math.max(0, n - 512); i < n; i++) {
    masterLp += masterAlpha * (buf[i] - masterLp);
  }
  for (let i = 0; i < n; i++) {
    masterLp += masterAlpha * (buf[i] - masterLp);
    // Warm soft headroom limiter
    buf[i] = Math.tanh(masterLp * 1.48) * 0.88;
  }
}

/**
 * Synthesizes a calm, relaxing 8-bar seamless looping fantasy ambient track ("Moonlit Hearth")
 * featuring soft felt piano, delicate Celtic harp arpeggios, warm string pads, and hall reverb
 * into a standard 16-bit PCM WAV buffer suitable for HTML5 Audio and Web Audio playback.
 */
export function synthesizeSneakyRetroTrackWav(sampleRate = 22050): {
  bytes: Uint8Array;
  mimeType: 'audio/wav';
  durationSec: number;
  sampleRate: number;
} {
  const bpm = RETRO_MENU_TRACKS.sneaky_tavern.bpm;
  const bars = RETRO_MENU_TRACKS.sneaky_tavern.bars;
  const beatSec = 60 / bpm;
  const barSec = beatSec * 4;
  const eighthSec = beatSec / 2;
  const durationSec = bars * barSec;
  const totalSamples = Math.floor(sampleRate * durationSec);
  const buf = new Float32Array(totalSamples);

  // Serene D-major / B-minor pastoral fantasy progression (8 spacious bars)
  const progression: ReadonlyArray<{
    root: string;
    pad: ReadonlyArray<string>;
    harp: ReadonlyArray<string | null>;
  }> = [
    // Bar 1: Dmaj9
    { root: 'D2', pad: ['D3', 'A3', 'F#4'], harp: ['D3', 'A3', 'E4', 'F#4', 'A4', 'F#4', 'E4', 'A3'] },
    // Bar 2: Bm7(11)
    { root: 'B1', pad: ['B2', 'F#3', 'D4'], harp: ['B2', 'F#3', 'D4', 'E4', 'F#4', 'D4', 'A3', 'F#3'] },
    // Bar 3: Gmaj9
    { root: 'G2', pad: ['G3', 'D4', 'B4'], harp: ['G2', 'D3', 'A3', 'B3', 'D4', 'F#4', 'D4', 'B3'] },
    // Bar 4: A6sus4 -> Aadd9
    { root: 'A2', pad: ['A3', 'E4', 'B4'], harp: ['A2', 'E3', 'B3', 'C#4', 'E4', 'C#4', 'B3', 'E3'] },
    // Bar 5: Bm9
    { root: 'B1', pad: ['B2', 'F#3', 'C#4'], harp: ['B2', 'F#3', 'D4', 'F#4', 'A4', 'F#4', 'D4', 'A3'] },
    // Bar 6: F#m7
    { root: 'F#2', pad: ['F#3', 'C#4', 'A4'], harp: ['F#2', 'C#3', 'A3', 'B3', 'C#4', 'E4', 'C#4', 'A3'] },
    // Bar 7: Gmaj7
    { root: 'G2', pad: ['G3', 'D4', 'F#4'], harp: ['G2', 'D3', 'B3', 'D4', 'F#4', 'G4', 'F#4', 'D4'] },
    // Bar 8: A9sus4 (soft floating turnaround back to Dmaj9)
    { root: 'A2', pad: ['A3', 'E4', 'G4'], harp: ['A2', 'E3', 'G3', 'B3', 'D4', 'B3', 'A3', null] },
  ];

  // Sparse, dreamy felt-piano melody notes: [barIndex, beatOffset, note, durationBeats, gain]
  const melodyEvents: ReadonlyArray<readonly [number, number, string, number, number]> = [
    // Bar 1 (Dmaj9)
    [0, 0.0, 'F#5', 2.6, 0.21],
    [0, 2.5, 'E5', 1.8, 0.18],
    // Bar 2 (Bm7)
    [1, 0.0, 'D5', 2.8, 0.20],
    [1, 3.0, 'A4', 1.6, 0.16],
    // Bar 3 (Gmaj9)
    [2, 0.0, 'B4', 2.2, 0.19],
    [2, 2.0, 'D5', 1.5, 0.18],
    [2, 3.0, 'F#5', 1.8, 0.20],
    // Bar 4 (A)
    [3, 0.0, 'E5', 3.4, 0.20],
    // Bar 5 (Bm9)
    [4, 0.0, 'A5', 2.4, 0.19],
    [4, 2.0, 'F#5', 1.6, 0.18],
    [4, 3.0, 'D5', 1.8, 0.17],
    // Bar 6 (F#m7)
    [5, 0.0, 'C#5', 2.6, 0.19],
    [5, 2.5, 'E5', 1.9, 0.18],
    // Bar 7 (Gmaj7)
    [6, 0.0, 'D5', 2.2, 0.19],
    [6, 2.0, 'B4', 2.2, 0.17],
    // Bar 8 (A9sus4 -> breathing silence into Bar 1)
    [7, 0.0, 'E5', 2.4, 0.18],
    [7, 2.0, 'D5', 2.2, 0.16],
  ];

  // 1. Render warm pad & deep cello root per bar
  progression.forEach((bar, barIdx) => {
    const barStart = barIdx * barSec;

    renderCalmAcousticVoice(buf, sampleRate, {
      startSec: barStart,
      durationSec: barSec * 1.12,
      freq: noteToFreq(bar.root),
      gain: 0.22,
      voice: 'cello_bass',
    });

    bar.pad.forEach((padNote, idx) => {
      renderWarmPadVoice(buf, sampleRate, {
        startSec: barStart,
        durationSec: barSec * 1.25,
        freq: noteToFreq(padNote),
        gain: idx === 0 ? 0.085 : 0.068,
      });
    });

    // 2. Render gentle rolling Celtic harp arpeggios
    bar.harp.forEach((harpNote, stepIdx) => {
      if (!harpNote) return;
      // Gentle musical velocity contour (softer on inner notes)
      const contour = stepIdx === 0 ? 0.145 : stepIdx === 4 ? 0.13 : 0.105;
      renderCalmAcousticVoice(buf, sampleRate, {
        startSec: barStart + stepIdx * eighthSec,
        durationSec: beatSec * 1.95,
        freq: noteToFreq(harpNote),
        gain: contour,
        voice: 'celtic_harp',
      });
    });
  });

  // 3. Render serene felt-piano melody notes
  melodyEvents.forEach(([barIdx, beatOffset, note, durBeats, gain]) => {
    renderCalmAcousticVoice(buf, sampleRate, {
      startSec: barIdx * barSec + beatOffset * beatSec,
      durationSec: durBeats * beatSec,
      freq: noteToFreq(note),
      gain,
      voice: 'felt_piano',
    });
  });

  // 4. Apply seamless circular hall reverb + warm analog low-pass polish
  applyWarmHallReverbAndFilter(buf, sampleRate);

  return {
    bytes: encodePcmToWav(buf, sampleRate),
    mimeType: 'audio/wav',
    durationSec,
    sampleRate,
  };
}

let cachedFallbackDataUrl: string | null = null;

function getOrCreateFallbackTrackDataUrl(sampleRate = 22050): string {
  if (cachedFallbackDataUrl) return cachedFallbackDataUrl;
  const { bytes, mimeType } = synthesizeSneakyRetroTrackWav(sampleRate);
  cachedFallbackDataUrl = bytesToDataUrl(bytes, mimeType);
  return cachedFallbackDataUrl;
}

const UNLOCK_EVENTS: ReadonlyArray<string> = [
  'click',
  'mousedown',
  'mouseup',
  'pointerdown',
  'keydown',
  'touchend',
  'touchstart',
];

/**
 * HTML5 Audio API music engine for looping retro Main Menu background music.
 * Serves the pre-rendered static WAV asset (CSP/iframe-safe) with automatic
 * synthesized data-URL fallback, and cleanly handles browser autoplay policies
 * by keeping capture-phase user-interaction unlock listeners active until
 * HTMLAudioElement.play() resolves.
 */
export class RetroMenuMusicEngine {
  private readonly trackId: RetroMenuTrackId = 'sneaky_tavern';
  private readonly createAudioFn: (src: string) => HtmlAudioLike;
  private readonly eventTarget: EventTargetLike | null;
  private readonly sampleRate: number;

  private audio: HtmlAudioLike | null = null;
  private usedFallbackDataUrl: boolean = false;
  private usingWebAudioFallback: boolean = false;
  private webAudioBuffer: AudioBuffer | null = null;
  private webAudioSource: AudioBufferSourceNode | null = null;
  private webAudioGain: GainNode | null = null;
  private status: MenuMusicStatus = 'stopped';
  private isMenuActive: boolean = false;

  private isMuted: boolean = false;
  private isAmbientMuted: boolean = false;
  private ambientEnvironmentsEnabled: boolean = true;
  private masterVolume: number = 0.85;
  private ambientVolume: number = 0.7;

  private unlockHandler: (() => void) | null = null;
  private listeners: Set<(snapshot: RetroMenuMusicSnapshot) => void> = new Set();

  constructor(options: RetroMenuMusicEngineOptions = {}) {
    this.sampleRate = options.sampleRate ?? 22050;
    this.createAudioFn =
      options.createAudio ??
      ((src: string) => {
        const el = new Audio(src);
        return el as unknown as HtmlAudioLike;
      });
    this.eventTarget =
      options.eventTarget !== undefined
        ? options.eventTarget
        : typeof window !== 'undefined'
        ? window
        : null;
  }

  private computeEffectiveVolume(): number {
    if (
      this.isMuted ||
      this.isAmbientMuted ||
      !this.ambientEnvironmentsEnabled
    ) {
      return 0;
    }
    // Comfortable, clearly audible level beneath UI clicks
    const raw = this.masterVolume * this.ambientVolume * 0.78;
    return Math.max(0, Math.min(1, Number(raw.toFixed(4))));
  }

  private shouldBeAudible(): boolean {
    return this.isMenuActive && this.computeEffectiveVolume() > 0;
  }

  private stopWebAudioFallback(): void {
    if (this.webAudioSource) {
      try {
        this.webAudioSource.stop();
        this.webAudioSource.disconnect();
      } catch {
        // Already stopped
      }
      this.webAudioSource = null;
    }
    if (this.webAudioGain) {
      try {
        this.webAudioGain.disconnect();
      } catch {
        // Ignore
      }
      this.webAudioGain = null;
    }
    this.usingWebAudioFallback = false;
  }

  private async tryStartWebAudioFallback(): Promise<boolean> {
    const ctx = audioService.getSharedAudioContext();
    if (!ctx || typeof ctx.decodeAudioData !== 'function') return false;

    try {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      if (ctx.state !== 'running' || !this.shouldBeAudible()) {
        return false;
      }

      if (!this.webAudioBuffer) {
        const raw = audioAssetPreloader.getRawArrayBuffer('menu_sneaky_tavern');
        const wavBytes = raw
          ? raw.slice(0)
          : synthesizeSneakyRetroTrackWav(this.sampleRate).bytes.buffer.slice(0);
        this.webAudioBuffer = await ctx.decodeAudioData(wavBytes as ArrayBuffer);
      }

      if (!this.shouldBeAudible() || !this.webAudioBuffer) return false;

      this.stopWebAudioFallback();
      const source = ctx.createBufferSource();
      source.buffer = this.webAudioBuffer;
      source.loop = true;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(this.computeEffectiveVolume(), ctx.currentTime);
      source.connect(gain);
      gain.connect(ctx.destination);
      source.start(ctx.currentTime);

      this.webAudioSource = source;
      this.webAudioGain = gain;
      this.usingWebAudioFallback = true;
      this.clearUnlockListeners();
      this.setStatus('playing');
      return true;
    } catch {
      return false;
    }
  }

  private switchToFallbackDataUrl(el: HtmlAudioLike): void {
    if (this.usedFallbackDataUrl) {
      void this.tryStartWebAudioFallback();
      return;
    }
    this.usedFallbackDataUrl = true;
    try {
      el.src = getOrCreateFallbackTrackDataUrl(this.sampleRate);
      el.loop = true;
      el.load?.();
      if (this.shouldBeAudible()) {
        this.attemptPlay();
      }
    } catch {
      void this.tryStartWebAudioFallback();
    }
  }

  private ensureAudioElement(): HtmlAudioLike | null {
    if (this.audio) return this.audio;
    if (typeof Audio === 'undefined' && !this.createAudioFn) {
      return null;
    }
    try {
      const preloadedUrl = audioAssetPreloader.getResolvedUrl('menu_sneaky_tavern');
      const primarySrc =
        preloadedUrl && !preloadedUrl.startsWith('blob:')
          ? preloadedUrl
          : RETRO_MENU_TRACK_URLS[this.trackId];
      const el = this.createAudioFn(primarySrc);
      el.loop = true;
      el.preload = 'auto';
      el.volume = this.computeEffectiveVolume();
      el.addEventListener?.('error', () => {
        this.switchToFallbackDataUrl(el);
      });
      this.audio = el;
      return el;
    } catch {
      return null;
    }
  }

  private syncDocumentAttributes(): void {
    if (typeof document === 'undefined' || !document.documentElement) return;
    document.documentElement.dataset.menuMusicStatus = this.status;
    document.documentElement.dataset.menuMusicTrack = this.trackId;
    if (this.audio) {
      document.documentElement.dataset.menuMusicSrc = this.audio.src.startsWith('data:')
        ? 'data:audio/wav'
        : this.audio.src;
    }
  }

  private notify(): void {
    this.syncDocumentAttributes();
    const snap = this.getSnapshot();
    this.listeners.forEach((cb) => {
      try {
        cb(snap);
      } catch {
        // Ignore subscriber errors
      }
    });
  }

  private setStatus(next: MenuMusicStatus): void {
    if (this.status === next) {
      this.syncDocumentAttributes();
      return;
    }
    this.status = next;
    this.notify();
  }

  private clearUnlockListeners(): void {
    if (!this.unlockHandler || !this.eventTarget) return;
    const handler = this.unlockHandler;
    this.unlockHandler = null;
    UNLOCK_EVENTS.forEach((evt) => {
      try {
        this.eventTarget?.removeEventListener(evt, handler, true);
      } catch {
        // Ignore
      }
    });
  }

  private attachUnlockListeners(): void {
    if (this.unlockHandler || !this.eventTarget) return;
    const handler = () => {
      if (!this.shouldBeAudible()) {
        this.clearUnlockListeners();
        return;
      }
      // Keep listeners active until audio.play() actually resolves!
      this.attemptPlay();
    };
    this.unlockHandler = handler;
    UNLOCK_EVENTS.forEach((evt) => {
      try {
        this.eventTarget?.addEventListener(evt, handler, {
          capture: true,
          passive: true,
        });
      } catch {
        // Ignore
      }
    });
  }

  private attemptPlay(): void {
    if (!this.shouldBeAudible()) {
      this.pauseElement(false);
      return;
    }

    const audio = this.ensureAudioElement();
    if (!audio) return;

    audio.loop = true;
    audio.volume = this.computeEffectiveVolume();

    let playResult: Promise<void> | void;
    try {
      playResult = audio.play();
    } catch {
      this.setStatus('waiting_for_interaction');
      this.attachUnlockListeners();
      return;
    }

    if (playResult && typeof (playResult as Promise<void>).then === 'function') {
      (playResult as Promise<void>)
        .then(() => {
          if (!this.shouldBeAudible()) {
            this.pauseElement(!this.isMenuActive);
            return;
          }
          this.clearUnlockListeners();
          this.setStatus('playing');
        })
        .catch((err: unknown) => {
          if (!this.shouldBeAudible()) {
            this.pauseElement(!this.isMenuActive);
            return;
          }
          const errName = (err as { name?: string })?.name || '';
          if (errName === 'NotSupportedError' && !this.usedFallbackDataUrl) {
            this.switchToFallbackDataUrl(audio);
            return;
          }
          if (errName === 'NotSupportedError' || errName === 'AbortError') {
            void this.tryStartWebAudioFallback().then((started) => {
              if (!started && this.shouldBeAudible()) {
                this.setStatus('waiting_for_interaction');
                this.attachUnlockListeners();
              }
            });
            return;
          }
          this.setStatus('waiting_for_interaction');
          this.attachUnlockListeners();
        });
    } else {
      this.clearUnlockListeners();
      this.setStatus('playing');
    }
  }

  private pauseElement(resetPosition: boolean): void {
    this.clearUnlockListeners();
    this.stopWebAudioFallback();
    if (this.audio) {
      try {
        this.audio.pause();
        if (resetPosition) {
          this.audio.currentTime = 0;
        }
      } catch {
        // Ignore media element errors
      }
    }
    this.setStatus(this.isMenuActive ? 'paused' : 'stopped');
  }

  // --- PUBLIC API ---

  public enterMenu(): void {
    this.isMenuActive = true;
    if (this.shouldBeAudible()) {
      if (this.status !== 'playing') {
        this.attemptPlay();
      } else if (this.audio) {
        this.audio.volume = this.computeEffectiveVolume();
        this.notify();
      }
    } else {
      this.pauseElement(false);
    }
  }

  public leaveMenu(): void {
    this.isMenuActive = false;
    this.pauseElement(true);
  }

  public stop(): void {
    this.isMenuActive = false;
    this.pauseElement(true);
  }

  public syncSettings(settings: RetroMenuMusicSettings): void {
    if (typeof settings.isMuted === 'boolean') {
      this.isMuted = settings.isMuted;
    }
    if (typeof settings.isAmbientMuted === 'boolean') {
      this.isAmbientMuted = settings.isAmbientMuted;
    }
    if (typeof settings.ambientEnvironmentsEnabled === 'boolean') {
      this.ambientEnvironmentsEnabled = settings.ambientEnvironmentsEnabled;
    }
    if (typeof settings.masterVolume === 'number') {
      this.masterVolume = Math.max(0, Math.min(100, settings.masterVolume)) / 100;
    }
    if (typeof settings.ambientVolume === 'number') {
      this.ambientVolume = Math.max(0, Math.min(100, settings.ambientVolume)) / 100;
    }

    const vol = this.computeEffectiveVolume();
    if (this.audio) {
      this.audio.volume = vol;
    }
    if (this.webAudioGain) {
      try {
        this.webAudioGain.gain.value = vol;
      } catch {
        // Ignore
      }
    }

    if (!this.isMenuActive) {
      this.notify();
      return;
    }

    if (vol <= 0) {
      this.pauseElement(false);
    } else if (this.status !== 'playing') {
      this.attemptPlay();
    } else {
      this.notify();
    }
  }

  public unlockFromUserGesture(): void {
    void audioService.unlockAudio();
    if (this.shouldBeAudible() && this.status !== 'playing') {
      this.attemptPlay();
    }
  }

  public getSnapshot(): RetroMenuMusicSnapshot {
    const track = RETRO_MENU_TRACKS[this.trackId];
    return {
      status: this.status,
      trackId: this.trackId,
      trackLabel: track.label,
      isMenuActive: this.isMenuActive,
      isMuted:
        this.isMuted || this.isAmbientMuted || !this.ambientEnvironmentsEnabled,
      effectiveVolume: this.computeEffectiveVolume(),
      waitingForInteraction: this.status === 'waiting_for_interaction',
    };
  }

  public subscribe(listener: (snapshot: RetroMenuMusicSnapshot) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}

audioAssetPreloader.registerFallbackGenerator('menu_sneaky_tavern', () =>
  synthesizeSneakyRetroTrackWav(22050)
);

export const retroMenuMusicEngine = new RetroMenuMusicEngine();
