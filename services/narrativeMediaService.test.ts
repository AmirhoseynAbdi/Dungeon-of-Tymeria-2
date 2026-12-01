import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_UPLOADED_IMAGE_BYTES,
  MAX_UPLOADED_VIDEO_BYTES,
  getQuickMediaPresets,
  inferNarrativeMediaKind,
  normalizeNarrativeMedia,
  validateUploadedMediaFile,
} from './narrativeMediaService';

test('inferNarrativeMediaKind distinguishes photos and videos from MIME types, data URLs, and extensions', () => {
  assert.equal(inferNarrativeMediaKind('https://example.com/clip.mp4'), 'VIDEO');
  assert.equal(inferNarrativeMediaKind('https://example.com/clip.webm?token=abc'), 'VIDEO');
  assert.equal(inferNarrativeMediaKind('data:video/webm;base64,AAAA'), 'VIDEO');
  assert.equal(inferNarrativeMediaKind('clip.mov', 'video/quicktime'), 'VIDEO');

  assert.equal(inferNarrativeMediaKind('https://example.com/scene.jpg'), 'IMAGE');
  assert.equal(inferNarrativeMediaKind('/src/assets/images/landmark_sun_shrine_1794150601312.jpg'), 'IMAGE');
  assert.equal(inferNarrativeMediaKind('data:image/png;base64,iVBOR'), 'IMAGE');
  assert.equal(inferNarrativeMediaKind('unknown-url', 'image/webp'), 'IMAGE');
});

test('normalizeNarrativeMedia cleans URLs, defaults layout/video flags, and rejects empty or unsafe URLs', () => {
  assert.equal(normalizeNarrativeMedia(undefined), undefined);
  assert.equal(normalizeNarrativeMedia({ url: '   ' }), undefined);
  assert.equal(normalizeNarrativeMedia({ url: 'javascript:alert(1)' }), undefined);

  const img = normalizeNarrativeMedia({
    url: '  /src/assets/images/landmark_sun_shrine_1794150601312.jpg  ',
    caption: '  Dawn at the Shrine  ',
  });
  assert.deepEqual(img, {
    kind: 'IMAGE',
    url: '/src/assets/images/landmark_sun_shrine_1794150601312.jpg',
    layout: 'FRAMED',
    caption: 'Dawn at the Shrine',
  });

  const vid = normalizeNarrativeMedia({
    url: 'https://cdn.example.com/intro.webm',
    layout: 'BACKDROP',
    loop: false,
    muted: false,
  });
  assert.deepEqual(vid, {
    kind: 'VIDEO',
    url: 'https://cdn.example.com/intro.webm',
    layout: 'BACKDROP',
    loop: false,
    muted: false,
  });

  const vidDefaults = normalizeNarrativeMedia({
    url: 'data:video/mp4;base64,AAAA',
  });
  assert.equal(vidDefaults?.kind, 'VIDEO');
  assert.equal(vidDefaults?.layout, 'FRAMED');
  assert.equal(vidDefaults?.loop, true);
  assert.equal(vidDefaults?.muted, true);
});

test('validateUploadedMediaFile enforces supported formats and byte limits', () => {
  assert.equal(
    validateUploadedMediaFile({ name: 'scene.jpg', type: 'image/jpeg', size: 120_000 }).ok,
    true
  );
  assert.equal(
    validateUploadedMediaFile({ name: 'cutscene.mp4', type: 'video/mp4', size: 1_500_000 }).ok,
    true
  );
  assert.equal(
    validateUploadedMediaFile({
      name: 'huge.mp4',
      type: 'video/mp4',
      size: MAX_UPLOADED_VIDEO_BYTES + 1,
    }).ok,
    false
  );
  assert.equal(
    validateUploadedMediaFile({
      name: 'huge.png',
      type: 'image/png',
      size: MAX_UPLOADED_IMAGE_BYTES + 1,
    }).ok,
    false
  );
  assert.equal(
    validateUploadedMediaFile({ name: 'notes.txt', type: 'text/plain', size: 50 }).ok,
    false
  );
});

test('getQuickMediaPresets includes built-in realm art, biomes, and custom photos', () => {
  const presets = getQuickMediaPresets([
    {
      id: 'bg_custom_1',
      name: 'Tavern Hearth',
      dataUrl: 'data:image/png;base64,AAAA',
      createdAt: 1700000000000,
    },
  ]);

  assert.ok(presets.some((p) => p.group === 'Realm Art'));
  assert.ok(presets.some((p) => p.group === 'Biome Scenes'));
  const custom = presets.find((p) => p.group === 'Custom Photos');
  assert.ok(custom);
  assert.equal(custom.label, 'Tavern Hearth');
});
