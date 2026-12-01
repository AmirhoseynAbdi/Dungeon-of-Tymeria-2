import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  AUDIO_ASSET_MANIFEST,
  AudioAssetPreloader,
  AudioManifestEntry,
  audioService,
} from './audioService';

function makeValidWavBuffer(byteCount = 128): ArrayBuffer {
  const buf = new ArrayBuffer(Math.max(44, byteCount));
  const bytes = new Uint8Array(buf);
  bytes[0] = 0x52; // R
  bytes[1] = 0x49; // I
  bytes[2] = 0x46; // F
  bytes[3] = 0x46; // F
  bytes[8] = 0x57; // W
  bytes[9] = 0x41; // A
  bytes[10] = 0x56; // V
  bytes[11] = 0x45; // E
  return buf;
}

test('AUDIO_ASSET_MANIFEST defines unique IDs and every file exists on disk as valid RIFF/WAVE audio', () => {
  assert.ok(AUDIO_ASSET_MANIFEST.length >= 9, 'expected menu music + 8 core SFX entries');
  const seenIds = new Set<string>();

  for (const entry of AUDIO_ASSET_MANIFEST) {
    assert.ok(!seenIds.has(entry.id), `duplicate manifest id: ${entry.id}`);
    seenIds.add(entry.id);
    assert.ok(entry.url.startsWith('/assets/audio/'), `unexpected url: ${entry.url}`);

    const diskPath = path.resolve(process.cwd(), 'public', entry.url.slice(1));
    assert.ok(fs.existsSync(diskPath), `missing manifest audio file on disk: ${diskPath}`);
    const bytes = fs.readFileSync(diskPath);
    assert.ok(bytes.byteLength > 1000, `manifest audio file too small: ${diskPath}`);
    assert.equal(bytes.subarray(0, 4).toString('ascii'), 'RIFF');
    assert.equal(bytes.subarray(8, 12).toString('ascii'), 'WAVE');
  }
});

test('AudioAssetPreloader preloads eager assets, deduplicates in-flight fetches, and caches URLs', async () => {
  const entries: AudioManifestEntry[] = [
    { id: 'sfx_click', url: '/assets/audio/sfx_click.wav', category: 'sfx', preload: 'eager', fallbackSynthKey: 'click' },
    { id: 'menu_track', url: '/assets/audio/sneaky_tavern.wav', category: 'music', loop: true, preload: 'eager' },
    { id: 'lazy_boss', url: '/assets/audio/lazy_boss.wav', category: 'music', preload: 'lazy' },
  ];

  const fetchCounts = new Map<string, number>();
  const createdBlobs: string[] = [];
  const revokedBlobs: string[] = [];

  const mockFetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    fetchCounts.set(url, (fetchCounts.get(url) || 0) + 1);
    await new Promise((r) => setTimeout(r, 15));
    return {
      ok: true,
      status: 200,
      headers: { get: () => 'audio/wav' },
      arrayBuffer: async () => makeValidWavBuffer(256),
    } as unknown as Response;
  }) as typeof fetch;

  const preloader = new AudioAssetPreloader(entries, {
    fetchFn: mockFetch,
    createObjectUrl: () => {
      const url = `blob:mock-${createdBlobs.length + 1}`;
      createdBlobs.push(url);
      return url;
    },
    revokeObjectUrl: (url) => {
      revokedBlobs.push(url);
    },
  });

  // Trigger two concurrent preloadAll() calls — fetches must be deduplicated
  const [report1, report2] = await Promise.all([
    preloader.preloadAll(),
    preloader.preloadAll(),
  ]);

  assert.equal(fetchCounts.get('/assets/audio/sfx_click.wav'), 1);
  assert.equal(fetchCounts.get('/assets/audio/sneaky_tavern.wav'), 1);
  assert.equal(fetchCounts.get('/assets/audio/lazy_boss.wav'), undefined, 'lazy entry should not preload by default');
  assert.equal(report1.loadedCount, 2);
  assert.equal(report2.loadedCount, 2);
  assert.equal(report1.errorCount, 0);
  assert.ok(preloader.getResolvedUrl('sfx_click')?.startsWith('blob:mock-'));
  assert.equal(preloader.getRawArrayBuffer('sfx_click')?.byteLength, 256);

  // Explicit includeLazy loads the lazy entry
  const fullReport = await preloader.preloadAll({ includeLazy: true });
  assert.equal(fullReport.status, 'ready');
  assert.equal(fullReport.loadedCount, 3);
  assert.equal(fullReport.totalCount, 3);

  preloader.dispose();
  assert.equal(revokedBlobs.length, createdBlobs.length);
});

test('AudioAssetPreloader falls back to deterministic WAV synthesis when a file 404s', async () => {
  const entries: AudioManifestEntry[] = [
    {
      id: 'sfx_click',
      url: '/assets/audio/missing_click.wav',
      category: 'sfx',
      preload: 'eager',
      fallbackSynthKey: 'click',
    },
  ];

  const mockFetch = (async () => ({
    ok: false,
    status: 404,
    headers: { get: () => 'text/plain' },
    arrayBuffer: async () => new ArrayBuffer(0),
  })) as unknown as typeof fetch;

  const preloader = new AudioAssetPreloader(entries, {
    fetchFn: mockFetch,
    createObjectUrl: null as unknown as (blob: Blob) => string,
  });

  const report = await preloader.preloadAll();
  assert.equal(report.status, 'degraded');
  assert.equal(report.loadedCount, 1);
  assert.equal(report.fallbackCount, 1);
  assert.equal(report.errorCount, 0);

  const asset = preloader.getAsset('sfx_click');
  assert.ok(asset);
  assert.equal(asset.status, 'fallback');
  assert.ok(asset.byteLength > 1000, 'synthesized fallback WAV should have valid byte length');
  assert.ok(asset.resolvedUrl.startsWith('data:audio/wav;base64,'));
});

test('audioService exposes manifest registration and reporting helpers cleanly', () => {
  const initialReport = audioService.getManifestReport();
  assert.ok(initialReport.totalCount >= 9);
  assert.equal(
    audioService.getPreloadedAudioUrl('menu_sneaky_tavern')?.includes('sneaky_tavern.wav') ||
      audioService.getPreloadedAudioUrl('menu_sneaky_tavern')?.startsWith('blob:') ||
      audioService.getPreloadedAudioUrl('menu_sneaky_tavern')?.startsWith('data:'),
    true
  );

  audioService.registerManifestEntry({
    id: 'custom_test_chime',
    url: 'data:audio/wav;base64,UklGRg==',
    category: 'sfx',
    preload: 'lazy',
  });
  assert.equal(audioService.getPreloadedAudioUrl('custom_test_chime'), 'data:audio/wav;base64,UklGRg==');
});

test('AudioAssetPreloader preserves static /assets/audio URLs at runtime when no custom object URL factory is supplied', async () => {
  const entries: AudioManifestEntry[] = [
    { id: 'sfx_click', url: '/assets/audio/sfx_click.wav', category: 'sfx', preload: 'eager', fallbackSynthKey: 'click' },
  ];
  const mockFetch = (async () => ({
    ok: true,
    status: 200,
    headers: { get: () => 'audio/wav' },
    arrayBuffer: async () => makeValidWavBuffer(256),
  })) as unknown as typeof fetch;

  const preloader = new AudioAssetPreloader(entries, { fetchFn: mockFetch });
  const report = await preloader.preloadAll();

  assert.equal(report.status, 'ready');
  assert.equal(report.loadedCount, 1);
  assert.equal(preloader.getResolvedUrl('sfx_click'), '/assets/audio/sfx_click.wav');
  assert.equal(preloader.getRawArrayBuffer('sfx_click')?.byteLength, 256);
});

test('audioService exposes diagnostics and toggles mute without throwing in headless environments', () => {
  audioService.setMuted(true);
  let diag = audioService.getAudioDiagnostics();
  assert.equal(diag.isMuted, true);

  audioService.applySoundSettings({
    isMuted: false,
    masterVolume: 75,
    sfxVolume: 65,
    ambientVolume: 60,
  });
  diag = audioService.getAudioDiagnostics();
  assert.equal(diag.isMuted, false);
  assert.equal(diag.masterVolume, 0.75);
  assert.equal(diag.sfxVolume, 0.65);

  const unsubscribe = audioService.onContextUnlocked(() => {});
  assert.equal(typeof unsubscribe, 'function');
  unsubscribe();
});

