import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EventTargetLike,
  HtmlAudioLike,
  noteToFreq,
  RetroMenuMusicEngine,
  synthesizeSneakyRetroTrackWav,
} from './retroMenuMusicEngine';
import { AmbientAudioManager } from './AmbientAudioManager';

function createMockEventTarget() {
  const listeners = new Map<string, Set<EventListenerOrEventListenerObject>>();
  const target: EventTargetLike = {
    addEventListener(type, listener) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(listener);
    },
    removeEventListener(type, listener) {
      listeners.get(type)?.delete(listener);
    },
  };
  const dispatch = (type: string) => {
    const set = listeners.get(type);
    if (!set) return;
    Array.from(set).forEach((fn) => {
      if (typeof fn === 'function') fn({ type } as Event);
      else fn.handleEvent({ type } as Event);
    });
  };
  const listenerCount = () => {
    let total = 0;
    listeners.forEach((s) => (total += s.size));
    return total;
  };
  return { target, dispatch, listenerCount };
}

function createMockHtmlAudio(opts: { blockFirstPlay?: boolean } = {}) {
  let playCalls = 0;
  let pauseCalls = 0;
  let shouldBlock = Boolean(opts.blockFirstPlay);

  const audio: HtmlAudioLike = {
    src: '',
    loop: false,
    preload: '',
    volume: 1,
    currentTime: 0,
    paused: true,
    play() {
      playCalls++;
      if (shouldBlock) {
        shouldBlock = false;
        const err = new Error('play() failed because the user did not interact with the document first.');
        err.name = 'NotAllowedError';
        return Promise.reject(err);
      }
      audio.paused = false;
      return Promise.resolve();
    },
    pause() {
      pauseCalls++;
      audio.paused = true;
    },
  };

  return {
    audio,
    getPlayCalls: () => playCalls,
    getPauseCalls: () => pauseCalls,
    setBlocked: (blocked: boolean) => {
      shouldBlock = blocked;
    },
  };
}

test('noteToFreq computes standard equal-temperament frequencies accurately', () => {
  assert.equal(Math.round(noteToFreq('A4') * 100) / 100, 440);
  assert.equal(Math.round(noteToFreq('A2') * 100) / 100, 110);
  assert.ok(Math.abs(noteToFreq('C5') - 523.25) < 0.05);
  assert.ok(Math.abs(noteToFreq('G#4') - 415.3) < 0.05);
});

test('synthesizeSneakyRetroTrackWav produces a valid non-silent 16-bit PCM WAV loop', () => {
  const wav = synthesizeSneakyRetroTrackWav(11025);
  assert.equal(wav.mimeType, 'audio/wav');
  assert.ok(wav.durationSec > 26 && wav.durationSec < 31, `expected ~28.24s calm loop, got ${wav.durationSec}`);
  assert.ok(wav.bytes.length > 44, 'WAV buffer should contain PCM sample data');

  // Verify RIFF / WAVE header
  const ascii = (offset: number, len: number) =>
    String.fromCharCode(...wav.bytes.subarray(offset, offset + len));
  assert.equal(ascii(0, 4), 'RIFF');
  assert.equal(ascii(8, 4), 'WAVE');
  assert.equal(ascii(12, 4), 'fmt ');
  assert.equal(ascii(36, 4), 'data');

  // Verify waveform has musical energy (non-zero amplitude) and valid 16-bit samples
  const view = new DataView(wav.bytes.buffer, wav.bytes.byteOffset, wav.bytes.byteLength);
  let maxAbs = 0;
  let nonZeroCount = 0;
  for (let offset = 44; offset < wav.bytes.byteLength; offset += 2) {
    const sample = view.getInt16(offset, true);
    const abs = Math.abs(sample);
    if (abs > maxAbs) maxAbs = abs;
    if (abs > 50) nonZeroCount++;
  }
  assert.ok(maxAbs > 4000, `expected audible amplitude, got peak ${maxAbs}`);
  assert.ok(nonZeroCount > 10000, 'expected sustained musical notes across the loop');
});

test('RetroMenuMusicEngine loops HTML5 Audio and unlocks cleanly after autoplay NotAllowedError', async () => {
  const mockAudio = createMockHtmlAudio({ blockFirstPlay: true });
  const events = createMockEventTarget();

  const engine = new RetroMenuMusicEngine({
    createAudio: (src) => {
      mockAudio.audio.src = src;
      return mockAudio.audio;
    },
    eventTarget: events.target,
    sampleRate: 8000,
  });

  engine.syncSettings({
    isMuted: false,
    isAmbientMuted: false,
    ambientEnvironmentsEnabled: true,
    masterVolume: 85,
    ambientVolume: 70,
  });

  engine.enterMenu();
  // Wait for rejected play() microtask
  await new Promise((r) => setTimeout(r, 10));

  let snap = engine.getSnapshot();
  assert.equal(mockAudio.audio.loop, true);
  assert.equal(snap.status, 'waiting_for_interaction');
  assert.equal(snap.waitingForInteraction, true);
  assert.ok(events.listenerCount() > 0, 'unlock listeners should be registered while waiting for interaction');
  assert.ok(mockAudio.audio.src.length > 10, 'audio src should be populated with WAV data/blob URL');

  // Simulate first user interaction (pointerdown)
  events.dispatch('pointerdown');
  await new Promise((r) => setTimeout(r, 10));

  snap = engine.getSnapshot();
  assert.equal(snap.status, 'playing');
  assert.equal(snap.waitingForInteraction, false);
  assert.equal(mockAudio.audio.paused, false);
  assert.equal(events.listenerCount(), 0, 'unlock listeners should be removed once playing');
  assert.equal(mockAudio.getPlayCalls(), 2);

  // Leave menu -> stops and rewinds track
  mockAudio.audio.currentTime = 6.2;
  engine.leaveMenu();
  snap = engine.getSnapshot();
  assert.equal(snap.status, 'stopped');
  assert.equal(snap.isMenuActive, false);
  assert.equal(mockAudio.audio.paused, true);
  assert.equal(mockAudio.audio.currentTime, 0);
});

test('RetroMenuMusicEngine respects mute and ambientEnvironmentsEnabled settings', async () => {
  const mockAudio = createMockHtmlAudio({ blockFirstPlay: false });
  const events = createMockEventTarget();

  const engine = new RetroMenuMusicEngine({
    createAudio: (src) => {
      mockAudio.audio.src = src;
      return mockAudio.audio;
    },
    eventTarget: events.target,
    sampleRate: 8000,
  });

  engine.enterMenu();
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(engine.getSnapshot().status, 'playing');

  // Muting ambient pauses menu music
  engine.syncSettings({ isAmbientMuted: true });
  assert.equal(engine.getSnapshot().status, 'paused');
  assert.equal(mockAudio.audio.paused, true);
  assert.equal(mockAudio.audio.volume, 0);

  // Unmuting resumes menu music
  engine.syncSettings({ isAmbientMuted: false });
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(engine.getSnapshot().status, 'playing');
  assert.equal(mockAudio.audio.paused, false);
  assert.ok(mockAudio.audio.volume > 0);

  // Disabling Audio Environments pauses menu music
  engine.syncSettings({ ambientEnvironmentsEnabled: false });
  assert.equal(engine.getSnapshot().status, 'paused');
  assert.equal(mockAudio.audio.paused, true);
});

test('AmbientAudioManager suppression silences in-game wind soundscapes during menu states', () => {
  const manager = new AmbientAudioManager();
  manager.setGameState('forest');
  assert.equal(manager.getSnapshot().isPlaying, true);
  assert.equal(manager.getSnapshot().suppressed, false);

  manager.setSuppressed(true);
  assert.equal(manager.getSnapshot().suppressed, true);
  assert.equal(manager.getSnapshot().isPlaying, false);
  assert.equal(manager.getSnapshot().effectiveVolume, 0);

  manager.setSuppressed(false);
  assert.equal(manager.getSnapshot().suppressed, false);
  assert.equal(manager.getSnapshot().isPlaying, true);
  assert.ok(manager.getSnapshot().effectiveVolume > 0);
});

test('RetroMenuMusicEngine keeps unlock listeners alive until play() resolves and falls back on media error', async () => {
  let blockRemaining = 2; // Reject initial play() AND first pointerdown, succeed on click!
  let errorListener: (() => void) | null = null;
  let loadCalls = 0;

  const audio: HtmlAudioLike = {
    src: '',
    loop: false,
    preload: '',
    volume: 1,
    currentTime: 0,
    paused: true,
    load() {
      loadCalls++;
    },
    addEventListener(type, listener) {
      if (type === 'error' && typeof listener === 'function') {
        errorListener = listener as () => void;
      }
    },
    play() {
      if (blockRemaining > 0) {
        blockRemaining--;
        const err = new Error('Autoplay blocked');
        err.name = 'NotAllowedError';
        return Promise.reject(err);
      }
      audio.paused = false;
      return Promise.resolve();
    },
    pause() {
      audio.paused = true;
    },
  };

  const events = createMockEventTarget();
  const engine = new RetroMenuMusicEngine({
    createAudio: (src) => {
      audio.src = src;
      return audio;
    },
    eventTarget: events.target,
    sampleRate: 8000,
  });

  engine.enterMenu();
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(audio.src, '/assets/audio/sneaky_tavern.wav');
  assert.equal(engine.getSnapshot().status, 'waiting_for_interaction');

  // First event (pointerdown) still rejected -> listeners MUST stay attached!
  events.dispatch('pointerdown');
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(engine.getSnapshot().status, 'waiting_for_interaction');
  assert.ok(events.listenerCount() > 0, 'listeners must remain active after rejected pointerdown');

  // Second event (click) succeeds -> playing and listeners cleared
  events.dispatch('click');
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(engine.getSnapshot().status, 'playing');
  assert.equal(events.listenerCount(), 0);

  // Triggering media error falls back to embedded WAV data URL
  assert.ok(errorListener, 'error listener should be registered on HTMLAudioElement');
  errorListener!();
  await new Promise((r) => setTimeout(r, 10));
  assert.ok(audio.src.startsWith('data:audio/wav;base64,'), 'should fall back to WAV data URL');
  assert.equal(loadCalls, 1);
  assert.equal(engine.getSnapshot().status, 'playing');
});

test('all public pixel-art images and menu audio WAV asset exist on disk', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { GENERATED_ASSETS } = await import('./assetService');
  const { ENVIRONMENT_THEME_LIST } = await import('../static/backgroundData');

  const checkPublicAsset = (urlPath: string) => {
    assert.ok(urlPath.startsWith('/assets/'), `expected /assets/ path, got ${urlPath}`);
    const diskPath = path.resolve(process.cwd(), 'public', urlPath.slice(1));
    assert.ok(fs.existsSync(diskPath), `missing public asset on disk: ${diskPath}`);
    const stat = fs.statSync(diskPath);
    assert.ok(stat.size > 1000, `asset unexpectedly small: ${diskPath} (${stat.size} bytes)`);
  };

  Object.values(GENERATED_ASSETS).forEach(checkPublicAsset);
  ENVIRONMENT_THEME_LIST.forEach((theme) => checkPublicAsset(theme.standardImage));
  checkPublicAsset('/assets/audio/sneaky_tavern.wav');
});

test('RetroMenuMusicEngine starts on static menu WAV path and recovers cleanly from NotSupportedError', async () => {
  let failOnceWithNotSupported = true;
  const events = createMockEventTarget();
  const audio: HtmlAudioLike = {
    src: '',
    loop: false,
    preload: '',
    volume: 1,
    currentTime: 0,
    paused: true,
    load() {},
    play() {
      if (failOnceWithNotSupported) {
        failOnceWithNotSupported = false;
        const err = new Error('Media element has no supported sources.');
        err.name = 'NotSupportedError';
        return Promise.reject(err);
      }
      audio.paused = false;
      return Promise.resolve();
    },
    pause() {
      audio.paused = true;
    },
  };

  const engine = new RetroMenuMusicEngine({
    createAudio: (src) => {
      audio.src = src;
      return audio;
    },
    eventTarget: events.target,
    sampleRate: 8000,
  });

  engine.enterMenu();
  await new Promise((r) => setTimeout(r, 20));

  assert.ok(
    audio.src.startsWith('data:audio/wav;base64,') || audio.src === '/assets/audio/sneaky_tavern.wav',
    `expected static or data fallback URL, got ${audio.src}`
  );
  assert.equal(engine.getSnapshot().status, 'playing');
  engine.leaveMenu();
});

