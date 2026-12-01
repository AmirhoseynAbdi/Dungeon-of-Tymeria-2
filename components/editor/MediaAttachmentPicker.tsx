import React, { useMemo, useRef, useState } from 'react';
import {
  NarrativeMediaAttachment,
  NarrativeMediaKind,
  NarrativeMediaLayout,
} from '../../types';
import { modService } from '../../services/modService';
import {
  getQuickMediaPresets,
  inferNarrativeMediaKind,
  validateUploadedMediaFile,
} from '../../services/narrativeMediaService';
import { usePlayableMediaSrc } from '../CinematicMediaFrame';
import { Film, Image as ImageIcon, Trash2, Upload } from 'lucide-react';

interface MediaAttachmentPickerProps {
  media?: NarrativeMediaAttachment;
  onChange: (next: NarrativeMediaAttachment | undefined) => void;
  testIdPrefix?: string;
}

export const MediaAttachmentPicker: React.FC<MediaAttachmentPickerProps> = ({
  media,
  onChange,
  testIdPrefix = 'beat-media',
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const previewSrc = usePlayableMediaSrc(media?.url || '', media?.kind || 'IMAGE');

  const presets = useMemo(
    () => getQuickMediaPresets(modService.getCustomBackgrounds()),
    []
  );

  const realmPresets = useMemo(
    () => presets.filter((p) => p.group === 'Realm Art'),
    [presets]
  );
  const biomePresets = useMemo(
    () => presets.filter((p) => p.group === 'Biome Scenes'),
    [presets]
  );
  const customPresets = useMemo(
    () => presets.filter((p) => p.group === 'Custom Photos'),
    [presets]
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const validation = validateUploadedMediaFile(file);
    if (!validation.ok || !validation.kind) {
      setErrorMsg(validation.error || 'Unsupported media file.');
      return;
    }

    setErrorMsg(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const kind = validation.kind!;
      onChange({
        kind,
        url: reader.result,
        layout: media?.layout || 'FRAMED',
        caption: media?.caption,
        ...(kind === 'VIDEO'
          ? { loop: media?.loop !== false, muted: media?.muted !== false }
          : {}),
      });
    };
    reader.onerror = () => {
      setErrorMsg('Failed to read the selected file.');
    };
    reader.readAsDataURL(file);
  };

  const handleUrlChange = (rawUrl: string) => {
    setErrorMsg(null);
    const trimmed = rawUrl.trim();
    if (!trimmed) {
      onChange(undefined);
      return;
    }
    const inferred = inferNarrativeMediaKind(trimmed);
    onChange({
      kind: inferred,
      url: trimmed,
      layout: media?.layout || 'FRAMED',
      caption: media?.caption,
      ...(inferred === 'VIDEO'
        ? { loop: media?.loop !== false, muted: media?.muted !== false }
        : {}),
    });
  };

  const handlePresetPick = (url: string) => {
    setErrorMsg(null);
    if (!url) return;
    onChange({
      kind: 'IMAGE',
      url,
      layout: media?.layout || 'FRAMED',
      caption: media?.caption,
    });
  };

  const handleKindSwitch = (kind: NarrativeMediaKind) => {
    if (!media) return;
    onChange({
      ...media,
      kind,
      ...(kind === 'VIDEO'
        ? { loop: media.loop !== false, muted: media.muted !== false }
        : { loop: undefined, muted: undefined }),
    });
  };

  const handleLayoutSwitch = (layout: NarrativeMediaLayout) => {
    if (!media) return;
    onChange({ ...media, layout });
  };

  const isDataUrl = Boolean(media?.url.startsWith('data:'));

  return (
    <div
      data-testid={`${testIdPrefix}-picker`}
      className="p-3.5 rounded-xl bg-[#120f0c] border border-[#e8ce9e]/14 space-y-3"
    >
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs">
          {media?.kind === 'VIDEO' ? (
            <Film size={14} className="text-[#dfb563]" />
          ) : (
            <ImageIcon size={14} className="text-[#dfb563]" />
          )}
          <span className="font-medium text-[#f4ead5]">Photo or Video</span>
          <span className="text-[#70624f]" aria-hidden="true">
            ·
          </span>
          <span className="text-[#b6a68d]">
            {media
              ? media.kind === 'VIDEO'
                ? 'Video Attached'
                : 'Photo Attached'
              : 'Optional visual paired with text'}
          </span>
        </div>

        {media && (
          <button
            type="button"
            data-testid={`${testIdPrefix}-remove-btn`}
            onClick={() => {
              setErrorMsg(null);
              onChange(undefined);
            }}
            className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#2a1715] hover:bg-[#3a1f1c] border border-[#cf564e]/40 text-xs text-[#f2a6a0] flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Trash2 size={12} />
            <span>Remove</span>
          </button>
        )}
      </div>

      {/* Quick Attach Controls: Upload + Realm Photo Preset + URL */}
      <div className="grid grid-cols-1 lg:grid-cols-[auto_1fr_1.2fr] gap-2.5 items-center">
        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,video/mp4,video/webm,video/quicktime,video/ogg"
            data-testid={`${testIdPrefix}-file-input`}
            onChange={handleFileChange}
            className="sr-only"
          />
          <button
            type="button"
            data-testid={`${testIdPrefix}-upload-btn`}
            onClick={() => fileInputRef.current?.click()}
            className="w-full lg:w-auto min-h-[40px] px-3.5 py-2 rounded-lg bg-[#241d17] hover:bg-[#2d241c] border border-[#dfb563]/40 text-xs font-medium text-[#f4ead5] flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Upload size={13} className="text-[#dfb563]" />
            <span>Upload Photo / Video</span>
          </button>
        </div>

        <select
          aria-label="Pick a built-in or custom realm photo"
          data-testid={`${testIdPrefix}-preset-select`}
          value={presets.some((p) => p.url === media?.url) ? media?.url || '' : ''}
          onChange={(e) => handlePresetPick(e.target.value)}
          className="min-h-[40px] px-3 py-2 rounded-lg bg-[#1b1612] border border-[#e8ce9e]/16 focus:border-[#dfb563] text-xs text-[#f4ead5] outline-none"
        >
          <option value="">Pick a Realm Photo...</option>
          <optgroup label="Realm Art">
            {realmPresets.map((p) => (
              <option key={p.id} value={p.url}>
                {p.label}
              </option>
            ))}
          </optgroup>
          <optgroup label="Biome Scenes">
            {biomePresets.map((p) => (
              <option key={p.id} value={p.url}>
                {p.label}
              </option>
            ))}
          </optgroup>
          {customPresets.length > 0 && (
            <optgroup label="Custom Photos">
              {customPresets.map((p) => (
                <option key={p.id} value={p.url}>
                  {p.label}
                </option>
              ))}
            </optgroup>
          )}
        </select>

        <input
          type="text"
          aria-label="Photo or video URL"
          data-testid={`${testIdPrefix}-url-input`}
          value={isDataUrl ? '' : media?.url || ''}
          onChange={(e) => handleUrlChange(e.target.value)}
          placeholder={
            isDataUrl
              ? 'Uploaded file attached (paste URL to replace)'
              : 'Or paste image / .mp4 / .webm URL...'
          }
          className="min-h-[40px] px-3 py-2 rounded-lg bg-[#1b1612] border border-[#e8ce9e]/16 focus:border-[#dfb563] text-xs text-[#f4ead5] outline-none"
        />
      </div>

      {errorMsg && (
        <p role="alert" className="text-xs text-[#f2a6a0]">
          {errorMsg}
        </p>
      )}

      {/* Live Preview & Presentation Controls when Media is Attached */}
      {media && (
        <div className="pt-2.5 border-t border-[#e8ce9e]/10 grid grid-cols-1 md:grid-cols-[200px_1fr] gap-3.5 items-start">
          {/* Compact Preview Frame */}
          <div className="w-full aspect-video rounded-lg overflow-hidden border border-[#dfb563]/30 bg-[#090705]">
            {media.kind === 'VIDEO' ? (
              previewSrc ? (
                <video
                  key={previewSrc}
                  src={previewSrc}
                  playsInline
                  muted
                  loop={media.loop !== false}
                  controls
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-[#090705]" />
              )
            ) : (
              <img
                src={media.url}
                alt={media.caption || 'Attached cinematic photo'}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover scale-[1.03]"
              />
            )}
          </div>

          {/* Display Options */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-3">
              {/* Media Type Toggle */}
              <div className="inline-flex items-center rounded-lg bg-[#1b1612] border border-[#e8ce9e]/14 p-0.5 text-xs">
                <button
                  type="button"
                  data-testid={`${testIdPrefix}-kind-image`}
                  onClick={() => handleKindSwitch('IMAGE')}
                  className={`min-h-[34px] px-3 py-1 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    media.kind === 'IMAGE'
                      ? 'bg-[#dfb563] text-[#120f0c]'
                      : 'text-[#b6a68d] hover:text-[#f4ead5]'
                  }`}
                >
                  Photo
                </button>
                <button
                  type="button"
                  data-testid={`${testIdPrefix}-kind-video`}
                  onClick={() => handleKindSwitch('VIDEO')}
                  className={`min-h-[34px] px-3 py-1 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    media.kind === 'VIDEO'
                      ? 'bg-[#dfb563] text-[#120f0c]'
                      : 'text-[#b6a68d] hover:text-[#f4ead5]'
                  }`}
                >
                  Video
                </button>
              </div>

              {/* Presentation Layout Toggle */}
              <div className="inline-flex items-center rounded-lg bg-[#1b1612] border border-[#e8ce9e]/14 p-0.5 text-xs">
                <button
                  type="button"
                  data-testid={`${testIdPrefix}-layout-framed`}
                  onClick={() => handleLayoutSwitch('FRAMED')}
                  className={`min-h-[34px] px-3 py-1 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    (media.layout || 'FRAMED') === 'FRAMED'
                      ? 'bg-[#dfb563] text-[#120f0c]'
                      : 'text-[#b6a68d] hover:text-[#f4ead5]'
                  }`}
                >
                  Beside Text
                </button>
                <button
                  type="button"
                  data-testid={`${testIdPrefix}-layout-backdrop`}
                  onClick={() => handleLayoutSwitch('BACKDROP')}
                  className={`min-h-[34px] px-3 py-1 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    media.layout === 'BACKDROP'
                      ? 'bg-[#dfb563] text-[#120f0c]'
                      : 'text-[#b6a68d] hover:text-[#f4ead5]'
                  }`}
                >
                  Full-Screen Stage
                </button>
              </div>
            </div>

            <input
              type="text"
              aria-label="Media caption"
              value={media.caption || ''}
              onChange={(e) =>
                onChange({
                  ...media,
                  caption: e.target.value || undefined,
                })
              }
              placeholder="Optional caption below photo or video..."
              className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-[#1b1612] border border-[#e8ce9e]/14 focus:border-[#dfb563] text-xs text-[#f4ead5] outline-none"
            />

            {media.kind === 'VIDEO' && (
              <div className="flex flex-wrap items-center gap-4 text-xs text-[#cbbca3]">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={media.loop !== false}
                    onChange={(e) =>
                      onChange({ ...media, loop: e.target.checked })
                    }
                    className="accent-[#dfb563]"
                  />
                  <span>Loop video</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={media.muted !== false}
                    onChange={(e) =>
                      onChange({ ...media, muted: e.target.checked })
                    }
                    className="accent-[#dfb563]"
                  />
                  <span>Start muted</span>
                </label>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
