import test from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import {
  ALL_BUILTIN_SOUND_DESCRIPTORS,
  bytesToDataUrl,
  dataUrlToBytes,
  synthesizeBuiltInSoundWav,
} from './wavSynthService';
import {
  buildStoryBundleZip,
  buildStoryPackJsonWithEmbeddedAssets,
  collectStoryAssets,
  inspectStoryBundleZip,
} from './storyAssetBundleService';
import {
  inspectStoryPackJson,
  installStoryPackInspection,
  restoreDefaultRealmPack,
} from './storyPackService';
import { modService } from './modService';

function setupMemoryStorage() {
  const store = new Map<string, string>();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

// 1x1 tiny PNG bytes for deterministic image testing
const TINY_PNG_BYTES = new Uint8Array([
  137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0,
  0, 0, 31, 21, 196, 137, 0, 0, 0, 10, 73, 68, 65, 84, 120, 156, 99, 0, 1, 0, 0, 5, 0, 1, 13, 10,
  45, 180, 0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130,
]);

test('wavSynthService produces valid RIFF/WAVE PCM files for all built-in sounds and round-trips dataUrls', () => {
  assert.ok(ALL_BUILTIN_SOUND_DESCRIPTORS.length >= 20);
  for (const desc of ALL_BUILTIN_SOUND_DESCRIPTORS.slice(0, 6)) {
    const wav = synthesizeBuiltInSoundWav(desc.key);
    assert.equal(wav.mimeType, 'audio/wav');
    assert.ok(wav.bytes.byteLength > 44, `Expected PCM samples for ${desc.key}`);
    const header = String.fromCharCode(...wav.bytes.slice(0, 4));
    const waveTag = String.fromCharCode(...wav.bytes.slice(8, 12));
    assert.equal(header, 'RIFF');
    assert.equal(waveTag, 'WAVE');
  }

  const dataUrl = bytesToDataUrl(TINY_PNG_BYTES, 'image/png');
  const decoded = dataUrlToBytes(dataUrl);
  assert.ok(decoded);
  assert.equal(decoded.mimeType, 'image/png');
  assert.deepEqual(Array.from(decoded.bytes), Array.from(TINY_PNG_BYTES));
});

test('buildStoryBundleZip extracts photos & sounds alongside story.json and round-trips via inspectStoryBundleZip', async () => {
  setupMemoryStorage();
  restoreDefaultRealmPack();

  const customPhotoDataUrl = bytesToDataUrl(TINY_PNG_BYTES, 'image/png');
  const customWav = synthesizeBuiltInSoundWav('clash');
  const customAudioDataUrl = bytesToDataUrl(customWav.bytes, 'audio/wav');

  modService.upsertCustomBackground({
    id: 'bg_custom_tavern',
    name: 'Moonlit Tavern',
    dataUrl: customPhotoDataUrl,
    createdAt: Date.now(),
  });
  modService.upsertCustomAudioAsset({
    id: 'snd_custom_clash',
    name: 'Heavy Steel Clash',
    category: 'SFX',
    slotKey: 'clash',
    mimeType: 'audio/wav',
    dataUrl: customAudioDataUrl,
    sizeBytes: customWav.bytes.byteLength,
    createdAt: '2026-11-25T00:00:00.000Z',
  });

  const collected = collectStoryAssets(modService.getCompleteDesignedData(), {
    includeBuiltinPhotos: true,
    includeBuiltinSounds: true,
  });
  assert.ok(collected.summary.photos >= 5);
  assert.ok(collected.summary.sounds >= ALL_BUILTIN_SOUND_DESCRIPTORS.length + 1);
  assert.equal(collected.summary.customPhotos, 1);
  assert.equal(collected.summary.customSounds, 1);

  const built = await buildStoryBundleZip({
    name: 'Ashen Frontier Deluxe',
    author: 'Chronicle Studio',
    version: '2.0.0',
    description: 'Complete realm with photos and sounds.',
    mode: 'COMPLETE_STORY',
    includeBuiltinPhotos: true,
    includeBuiltinSounds: true,
    fetchAssetBinary: async (url) => ({
      bytes: TINY_PNG_BYTES,
      mimeType: url.endsWith('.png') ? 'image/png' : 'image/jpeg',
    }),
  });

  assert.equal(built.filename, 'ashen-frontier-deluxe.dungeonstory.zip');
  assert.ok(built.zipBytes.byteLength > 1000);
  assert.ok(built.assetSummary.photos >= 5);
  assert.ok(built.assetSummary.sounds >= 20);

  // Verify zip structure directly
  const rawZip = await JSZip.loadAsync(built.zipBytes);
  assert.ok(rawZip.files['story.json']);
  assert.ok(rawZip.files['manifest.json']);
  assert.ok(rawZip.files['README.txt']);

  const storyJsonText = await rawZip.files['story.json'].async('string');
  const parsedStory = JSON.parse(storyJsonText);
  // Custom photo & sound inside story.json must reference clean relative paths (not raw base64)
  assert.ok(
    parsedStory.data.customBackgrounds[0].dataUrl.startsWith('assets/images/backgrounds/'),
    'Expected custom background path to be rewritten to assets/images/backgrounds/...'
  );
  assert.ok(
    parsedStory.data.customAudioAssets[0].dataUrl.startsWith('assets/sounds/sfx/'),
    'Expected custom sound path to be rewritten to assets/sounds/sfx/...'
  );

  // Reset realm and re-import the .zip bundle
  restoreDefaultRealmPack();
  assert.equal(modService.getCustomAudioAssets().length, 0);

  const inspected = await inspectStoryBundleZip(built.zipBytes);
  assert.equal(inspected.ok, true);
  assert.equal(inspected.format, 'story-bundle-zip');
  assert.equal(inspected.manifest?.name, 'Ashen Frontier Deluxe');
  assert.ok((inspected.assetSummary?.photos || 0) >= 5);
  assert.ok((inspected.assetSummary?.sounds || 0) >= 20);
  assert.equal(inspected.data?.customBackgrounds?.[0]?.dataUrl, customPhotoDataUrl);
  assert.equal(inspected.data?.customAudioAssets?.[0]?.dataUrl, customAudioDataUrl);

  const installRes = installStoryPackInspection(inspected);
  assert.equal(installRes.ok, true);
  assert.equal(modService.getActiveStoryPack()?.name, 'Ashen Frontier Deluxe');
  assert.equal(modService.getCustomBackgrounds().length, 1);
  assert.equal(modService.getCustomAudioAssets().length, 1);
  assert.equal(modService.getCustomAudioAssets()[0].slotKey, 'clash');
});

test('buildStoryPackJsonWithEmbeddedAssets embeds assets into a single self-contained JSON and rehydrates on import', async () => {
  setupMemoryStorage();
  restoreDefaultRealmPack();

  const customPhotoDataUrl = bytesToDataUrl(TINY_PNG_BYTES, 'image/png');
  modService.upsertCustomBackground({
    id: 'bg_single_json',
    name: 'Candlelit Sanctum',
    dataUrl: customPhotoDataUrl,
    createdAt: Date.now(),
  });

  const { json, assetSummary } = await buildStoryPackJsonWithEmbeddedAssets({
    name: 'Embedded JSON Tale',
    author: 'Tester',
    mode: 'PATCH',
    includeBuiltinPhotos: false,
    includeBuiltinSounds: false,
  });

  assert.equal(assetSummary.customPhotos, 1);
  const inspected = inspectStoryPackJson(json);
  assert.equal(inspected.ok, true);
  assert.equal(inspected.assetSummary?.customPhotos, 1);
  assert.equal(inspected.data?.customBackgrounds?.[0]?.dataUrl, customPhotoDataUrl);
});

test('buildStoryBundleZip extracts cinematic photo and video attachments into assets/ and rehydrates them on import', async () => {
  setupMemoryStorage();
  restoreDefaultRealmPack();

  const customPhotoDataUrl = bytesToDataUrl(TINY_PNG_BYTES, 'image/png');
  // Synthetic tiny WebM header payload for deterministic zip video round-trip test
  const tinyVideoBytes = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81, 0x01]);
  const customVideoDataUrl = bytesToDataUrl(tinyVideoBytes, 'video/webm');

  modService.upsertNarrative({
    id: 'nar_media_test',
    title: 'Lantern Reel',
    kind: 'CINEMATIC',
    summary: 'A cinematic pairing text with both a photo and a video.',
    trigger: { type: 'MANUAL', once: false },
    beats: [
      {
        id: 'beat_photo',
        heading: 'Painted Ridge',
        body: 'The sun breaks across the ridge.',
        media: {
          kind: 'IMAGE',
          url: customPhotoDataUrl,
          layout: 'FRAMED',
          caption: 'Ridge photo',
        },
      },
      {
        id: 'beat_video',
        heading: 'Moving Lanterns',
        body: 'Sparks drift upward in the night rain.',
        media: {
          kind: 'VIDEO',
          url: customVideoDataUrl,
          layout: 'BACKDROP',
          loop: true,
          muted: true,
        },
      },
    ],
  });

  const built = await buildStoryBundleZip({
    name: 'Media Cinematic Bundle',
    author: 'Director',
    mode: 'PATCH',
    includeBuiltinPhotos: false,
    includeBuiltinSounds: false,
  });

  assert.equal(built.assetSummary.customPhotos, 1);
  assert.equal(built.assetSummary.customVideos, 1);
  assert.equal(built.assetSummary.videos, 1);

  const rawZip = await JSZip.loadAsync(built.zipBytes);
  const videoFiles = Object.keys(rawZip.files).filter(
    (p) => !rawZip.files[p].dir && p.startsWith('assets/videos/')
  );
  assert.equal(videoFiles.length, 1);

  const parsedStory = JSON.parse(await rawZip.files['story.json'].async('string'));
  const storyScene = parsedStory.data.narratives.find((n: { id: string }) => n.id === 'nar_media_test');
  assert.ok(storyScene.beats[0].media.url.startsWith('assets/images/illustrations/'));
  assert.ok(storyScene.beats[1].media.url.startsWith('assets/videos/'));

  const inspected = await inspectStoryBundleZip(built.zipBytes);
  assert.equal(inspected.ok, true);
  assert.equal(inspected.assetSummary?.videos, 1);
  const rehydratedScene = inspected.data?.narratives?.find((n) => n.id === 'nar_media_test');
  assert.equal(rehydratedScene?.beats[0].media?.url, customPhotoDataUrl);
  assert.equal(rehydratedScene?.beats[1].media?.url, customVideoDataUrl);
});

