import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CustomAudioAsset,
  CustomAudioCategory,
  CustomBackgroundAsset,
  StoryPackAssetEntry,
  StoryPackMode,
} from '../types';
import { modService } from '../services/modService';
import {
  DEFAULT_STORY_PACK_ID,
  storyPackLibraryService,
} from '../services/storyPackLibraryService';
import {
  StoryPackInspectionResult,
  buildStoryPackFile,
  buildStoryPackFilename,
  countDesignedEntities,
  inspectStoryPackJson,
  restoreDefaultRealmPack,
} from '../services/storyPackService';
import {
  buildStoryBundleZip,
  buildStoryPackJsonWithEmbeddedAssets,
  inspectStoryBundleZip,
  previewActiveRealmAssets,
} from '../services/storyAssetBundleService';
import {
  ALL_BUILTIN_SOUND_DESCRIPTORS,
  bytesToDataUrl,
  synthesizeBuiltInSoundWav,
} from '../services/wavSynthService';
import { audioService } from '../services/audioService';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Copy,
  Download,
  FileArchive,
  FileJson,
  Film,
  GitBranch,
  Globe,
  Image as ImageIcon,
  Loader2,
  MapPin,
  Music,
  Package,
  Pencil,
  Play,
  RotateCcw,
  ScrollText,
  Shield,
  Skull,
  Square,
  Trash2,
  Upload,
  Users,
  Video,
  Volume2,
  Wand2,
  X,
} from 'lucide-react';

interface StoryPackModalProps {
  isOpen: boolean;
  initialTab?: 'export' | 'assets' | 'import';
  onClose: () => void;
  onPackChanged: () => void;
}

const SOUND_SLOT_OPTIONS: Array<{ value: string; label: string; category: CustomAudioCategory }> = [
  { value: '', label: 'Standalone Audio Track', category: 'MUSIC' },
  { value: 'click', label: 'UI: Button Click', category: 'SFX' },
  { value: 'success', label: 'UI: Quest / Action Success', category: 'SFX' },
  { value: 'equip', label: 'UI: Gear Equip', category: 'SFX' },
  { value: 'clash', label: 'Combat: Blade Clash', category: 'SFX' },
  { value: 'hurt', label: 'Combat: Damage Impact', category: 'SFX' },
  { value: 'fire', label: 'Spell: Fire', category: 'SFX' },
  { value: 'ice', label: 'Spell: Frost', category: 'SFX' },
  { value: 'lightning', label: 'Spell: Lightning', category: 'SFX' },
  { value: 'heal', label: 'Spell: Healing', category: 'SFX' },
  { value: 'woodland_breeze', label: 'Ambient: Woodland Breeze', category: 'AMBIENT' },
  { value: 'cavern_drips', label: 'Ambient: Cavern Drips', category: 'AMBIENT' },
  { value: 'castle_echoes', label: 'Ambient: Castle Echoes', category: 'AMBIENT' },
  { value: 'hearth_fire', label: 'Ambient: Hearth Fire', category: 'AMBIENT' },
  { value: 'arid_wind', label: 'Ambient: Desert Wind', category: 'AMBIENT' },
  { value: 'alpine_gale', label: 'Ambient: Highland Wind', category: 'AMBIENT' },
  { value: 'marsh_night', label: 'Ambient: Misty Marsh', category: 'AMBIENT' },
  { value: 'arctic_wind', label: 'Ambient: Frost Wind', category: 'AMBIENT' },
];

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const StoryPackModal: React.FC<StoryPackModalProps> = ({
  isOpen,
  initialTab = 'export',
  onClose,
  onPackChanged,
}) => {
  const [tab, setTab] = useState<'export' | 'assets' | 'import'>(initialTab);
  const [packName, setPackName] = useState(
    () => modService.getActiveStoryPack()?.name || 'Chronicles of Tymeria'
  );
  const [packAuthor, setPackAuthor] = useState(
    () => modService.getActiveStoryPack()?.author || 'Realm Creator'
  );
  const [packVersion, setPackVersion] = useState(
    () => modService.getActiveStoryPack()?.version || '1.0.0'
  );
  const [packDescription, setPackDescription] = useState(
    () =>
      modService.getActiveStoryPack()?.description ||
      'A playable custom story world containing locations, quests, cinematics, writings, photos, sounds, and cards.'
  );
  const [exportMode, setExportMode] = useState<StoryPackMode>('COMPLETE_STORY');

  // Asset extraction toggles
  const [includeBuiltinPhotos, setIncludeBuiltinPhotos] = useState(true);
  const [includeBuiltinSounds, setIncludeBuiltinSounds] = useState(true);
  const [embedAssetsInJson, setEmbedAssetsInJson] = useState(true);
  const [isExportingZip, setIsExportingZip] = useState(false);

  // Assets tab state
  const [assetFilter, setAssetFilter] = useState<'all' | 'photos' | 'sounds' | 'custom'>('all');
  const [newSoundSlot, setNewSoundSlot] = useState('');
  const [playingAssetId, setPlayingAssetId] = useState<string | null>(null);

  // Import tab state
  const [rawImportJson, setRawImportJson] = useState('');
  const [importedFilename, setImportedFilename] = useState<string | null>(null);
  const [isReadingImport, setIsReadingImport] = useState(false);
  const [preview, setPreview] = useState<StoryPackInspectionResult | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);

  const importFileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const uploadSoundInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
      const current = storyPackLibraryService.getActivePack().manifest;
      setPackName(current.name || 'Chronicles of Tymeria');
      setPackAuthor(current.author || 'Realm Creator');
      setPackVersion(current.version || '1.0.0');
      setPackDescription(
        current.description ||
          'A playable custom story world containing locations, quests, cinematics, writings, photos, sounds, and cards.'
      );
      setRefreshTick((t) => t + 1);
    } else {
      audioService.stopPreviewAudio();
      setPlayingAssetId(null);
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    return () => {
      audioService.stopPreviewAudio();
    };
  }, []);

  const activePack = useMemo(() => {
    void refreshTick;
    return modService.getActiveStoryPack();
  }, [refreshTick, isOpen]);

  const exportCounts = useMemo(() => {
    void refreshTick;
    const data =
      exportMode === 'COMPLETE_STORY'
        ? modService.getCompleteDesignedData()
        : modService.loadMods();
    return countDesignedEntities(data);
  }, [exportMode, refreshTick, isOpen]);

  const collectedAssets = useMemo(() => {
    void refreshTick;
    return previewActiveRealmAssets(exportMode, {
      includeBuiltinPhotos,
      includeBuiltinSounds,
    });
  }, [exportMode, includeBuiltinPhotos, includeBuiltinSounds, refreshTick, isOpen]);

  const allRealmAssets = useMemo(() => {
    void refreshTick;
    return previewActiveRealmAssets('COMPLETE_STORY', {
      includeBuiltinPhotos: true,
      includeBuiltinSounds: true,
    });
  }, [refreshTick, isOpen]);

  const filteredAssets = useMemo(() => {
    return allRealmAssets.entries.filter((entry) => {
      const isPhoto =
        entry.kind === 'portrait' ||
        entry.kind === 'background' ||
        entry.kind === 'map' ||
        entry.kind === 'illustration';
      if (assetFilter === 'photos') return isPhoto;
      if (assetFilter === 'sounds') return !isPhoto;
      if (assetFilter === 'custom') return entry.origin === 'custom';
      return true;
    });
  }, [allRealmAssets.entries, assetFilter]);

  if (!isOpen) return null;

  const showToast = (ok: boolean, text: string) => {
    setFeedback({ ok, text });
    window.setTimeout(() => {
      setFeedback((prev) => (prev?.text === text ? null : prev));
    }, 5200);
  };

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const getPackBaseOptions = () => ({
    name: packName.trim() || 'Untitled Realm Story',
    author: packAuthor.trim() || 'Realm Creator',
    version: packVersion.trim() || '1.0.0',
    description: packDescription.trim(),
    mode: exportMode,
    tags: [exportMode === 'COMPLETE_STORY' ? 'Complete World' : 'Patch'],
  });

  const handlePublishZipBundle = async () => {
    if (isExportingZip) return;
    setIsExportingZip(true);
    audioService.playUiSound('click');
    try {
      const built = await buildStoryBundleZip({
        ...getPackBaseOptions(),
        includeBuiltinPhotos,
        includeBuiltinSounds,
      });
      const blob = new Blob([built.zipBytes as BlobPart], { type: 'application/zip' });
      triggerDownload(blob, built.filename);
      showToast(
        true,
        `Published ${built.filename} (${exportCounts.total} entities, ${built.assetSummary.photos} photos, ${built.assetSummary.sounds} sounds).`
      );
    } catch {
      showToast(false, 'Unable to package Story Bundle archive.');
    } finally {
      setIsExportingZip(false);
    }
  };

  const handleDownloadJsonExport = async () => {
    audioService.playUiSound('click');
    try {
      const baseOpts = getPackBaseOptions();
      const filename = buildStoryPackFilename(baseOpts.name);
      if (embedAssetsInJson) {
        const { json, assetSummary } = await buildStoryPackJsonWithEmbeddedAssets({
          ...baseOpts,
          includeBuiltinPhotos,
          includeBuiltinSounds,
        });
        triggerDownload(new Blob([json], { type: 'application/json' }), filename);
        showToast(
          true,
          `Exported ${filename} with ${assetSummary.photos} photos & ${assetSummary.sounds} sounds embedded.`
        );
      } else {
        const pack = buildStoryPackFile(baseOpts);
        const json = JSON.stringify(pack, null, 2);
        triggerDownload(new Blob([json], { type: 'application/json' }), filename);
        showToast(true, `Exported ${filename} (${exportCounts.total} designed entities).`);
      }
    } catch {
      showToast(false, 'Unable to export Story Pack JSON.');
    }
  };

  const handleCopyJson = async () => {
    try {
      audioService.playUiSound('click');
      const pack = buildStoryPackFile(getPackBaseOptions());
      const json = JSON.stringify(pack, null, 2);
      await navigator.clipboard.writeText(json);
      showToast(true, 'Copied Story Pack JSON to clipboard.');
    } catch {
      showToast(false, 'Clipboard unavailable — use Download instead.');
    }
  };

  const handleUploadCustomPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 3.5 * 1024 * 1024) {
      showToast(false, 'Please choose an image smaller than 3.5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl.startsWith('data:image/')) {
        showToast(false, 'Selected file is not a valid image.');
        return;
      }
      const cleanName = file.name.replace(/\.[^.]+$/, '') || 'Custom Photo';
      const asset: CustomBackgroundAsset = {
        id: `bg_custom_${Date.now().toString(36)}`,
        name: cleanName,
        dataUrl,
        createdAt: Date.now(),
      };
      modService.upsertCustomBackground(asset);
      onPackChanged();
      setRefreshTick((t) => t + 1);
      showToast(true, `Added photo "${cleanName}" — it will be extracted when you publish.`);
    };
    reader.readAsDataURL(file);
  };

  const handleUploadCustomSound = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 3.5 * 1024 * 1024) {
      showToast(false, 'Please choose an audio clip smaller than 3.5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl.startsWith('data:audio/') && !dataUrl.startsWith('data:application/ogg')) {
        showToast(false, 'Selected file is not a supported audio format (.mp3, .wav, .ogg, .m4a).');
        return;
      }
      const cleanName = file.name.replace(/\.[^.]+$/, '') || 'Custom Sound';
      const slotOption = SOUND_SLOT_OPTIONS.find((o) => o.value === newSoundSlot);
      const asset: CustomAudioAsset = {
        id: `snd_custom_${Date.now().toString(36)}`,
        name: cleanName,
        category: slotOption?.category || 'SFX',
        ...(newSoundSlot ? { slotKey: newSoundSlot } : {}),
        mimeType: file.type || 'audio/mpeg',
        dataUrl,
        sizeBytes: file.size,
        createdAt: new Date().toISOString(),
      };
      modService.upsertCustomAudioAsset(asset);
      onPackChanged();
      setRefreshTick((t) => t + 1);
      showToast(
        true,
        `Added sound "${cleanName}"${newSoundSlot ? ` (bound to ${slotOption?.label || newSoundSlot})` : ''}.`
      );
    };
    reader.readAsDataURL(file);
  };

  const handleDeleteCustomAsset = (entry: StoryPackAssetEntry) => {
    audioService.playUiSound('click');
    const isPhoto =
      entry.kind === 'portrait' ||
      entry.kind === 'background' ||
      entry.kind === 'map' ||
      entry.kind === 'illustration';
    if (isPhoto && entry.slotKey) {
      modService.deleteCustomBackground(entry.slotKey);
    } else if (!isPhoto) {
      modService.deleteCustomAudioAsset(entry.id);
    }
    onPackChanged();
    setRefreshTick((t) => t + 1);
    showToast(true, `Removed custom asset "${entry.label}".`);
  };

  const handlePlaySoundAsset = (entry: StoryPackAssetEntry) => {
    if (playingAssetId === entry.id) {
      audioService.stopPreviewAudio();
      setPlayingAssetId(null);
      return;
    }

    let playableUrl = entry.dataUrl || '';
    if (!playableUrl && entry.sourceUrl?.startsWith('data:')) {
      playableUrl = entry.sourceUrl;
    } else if (!playableUrl && entry.sourceUrl?.startsWith('synth://')) {
      const key = entry.sourceUrl.slice('synth://'.length);
      const wav = synthesizeBuiltInSoundWav(key);
      playableUrl = bytesToDataUrl(wav.bytes, wav.mimeType);
    }

    if (!playableUrl) return;
    setPlayingAssetId(entry.id);
    audioService.previewAudioDataUrl(playableUrl, 0.85);
    window.setTimeout(() => {
      setPlayingAssetId((cur) => (cur === entry.id ? null : cur));
    }, 2600);
  };

  const handleInspectRaw = (raw: string) => {
    setRawImportJson(raw);
    setImportedFilename(null);
    if (!raw.trim()) {
      setPreview(null);
      return;
    }
    setPreview(inspectStoryPackJson(raw));
  };

  const handleImportFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsReadingImport(true);
    setImportedFilename(file.name);
    try {
      const isZip =
        file.name.toLowerCase().endsWith('.zip') ||
        file.type === 'application/zip' ||
        file.type === 'application/x-zip-compressed';

      if (isZip) {
        const buffer = await file.arrayBuffer();
        const result = await inspectStoryBundleZip(buffer);
        setRawImportJson('');
        setPreview(result);
      } else {
        const text = await file.text();
        setRawImportJson(text);
        setPreview(inspectStoryPackJson(text));
      }
    } catch {
      setPreview({
        ok: false,
        error: 'Unable to read the selected file.',
      });
    } finally {
      setIsReadingImport(false);
    }
  };

  const handleInstallPack = async () => {
    if (!preview || !preview.ok) return;
    audioService.playUiSound('click');
    const res = await storyPackLibraryService.importPackFromInspection(preview, {
      activate: true,
    });
    if (res.ok && res.entry) {
      onPackChanged();
      setRefreshTick((t) => t + 1);
      setPackName(res.entry.manifest.name);
      setPackAuthor(res.entry.manifest.author);
      setPackVersion(res.entry.manifest.version);
      setPackDescription(res.entry.manifest.description);
      setRawImportJson('');
      setImportedFilename(null);
      setPreview(null);
      showToast(
        true,
        `Added "${res.entry.manifest.name}" to your Story Packs Library and switched to it.`
      );
    } else {
      showToast(false, res.error || 'Could not install Story Pack.');
    }
  };

  const handleRestoreDefault = async () => {
    audioService.playUiSound('click');
    const activeId = storyPackLibraryService.getActivePackId();
    if (activeId === DEFAULT_STORY_PACK_ID) {
      await storyPackLibraryService.resetBuiltInDefaultPack();
    } else {
      restoreDefaultRealmPack();
      await storyPackLibraryService.selectPack(DEFAULT_STORY_PACK_ID);
    }
    onPackChanged();
    setConfirmRestore(false);
    setRefreshTick((t) => t + 1);
    showToast(true, 'Restored the built-in Chronicles of Tymeria realm data.');
  };

  const summaryStats = [
    { label: 'Locations', value: exportCounts.locations, icon: <MapPin size={11} /> },
    { label: 'Quests', value: exportCounts.quests, icon: <ScrollText size={11} /> },
    { label: 'Narratives', value: exportCounts.narratives, icon: <Film size={11} /> },
    { label: 'Story Tree', value: exportCounts.storyNodes, icon: <GitBranch size={11} /> },
    { label: 'Factions', value: exportCounts.factions, icon: <Shield size={11} /> },
    { label: 'NPCs & Cards', value: exportCounts.agents, icon: <Users size={11} /> },
    { label: 'Bestiary', value: exportCounts.mobs, icon: <Skull size={11} /> },
    { label: 'Events', value: exportCounts.events, icon: <BookOpen size={11} /> },
    { label: 'Items', value: exportCounts.items, icon: <Package size={11} /> },
    { label: 'Magic & Skills', value: exportCounts.spells + exportCounts.abilities, icon: <Wand2 size={11} /> },
    { label: 'Photos & Art', value: collectedAssets.summary.photos, icon: <ImageIcon size={11} />, highlight: true },
    { label: 'Sounds & Audio', value: collectedAssets.summary.sounds, icon: <Volume2 size={11} />, highlight: true },
  ];

  const previewPhotos = (preview?.assets || [])
    .filter(
      (a) =>
        (a.kind === 'portrait' ||
          a.kind === 'background' ||
          a.kind === 'map' ||
          a.kind === 'illustration') &&
        (a.dataUrl || a.sourceUrl)
    )
    .slice(0, 6);

  return (
    <div className="fixed inset-0 z-[130] bg-[#0b0907]/85 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-5 select-none">
      <div
        data-testid="story-pack-modal"
        className="w-full max-w-4xl max-h-[90vh] bg-[#1b1612] border border-[#e8ce9e]/20 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-[#e8ce9e]/14 bg-[#241d17] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3 shrink-0">
          <div className="flex items-center justify-between gap-2.5 min-w-0 sm:flex-1">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <Package size={18} className="text-[#dfb563] shrink-0" />
              <div className="min-w-0">
                <h2 className="font-serif font-semibold text-base text-[#f4ead5] truncate">
                  Story Pack Publisher &amp; Assets
                </h2>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[#b6a68d] mt-0.5">
                  <span className="inline-flex items-center gap-1">
                    <FileJson size={11} className="text-[#dfb563]" />
                    <span>JSON</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <ImageIcon size={11} className="text-[#dfb563]" />
                    <span>Photos</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Volume2 size={11} className="text-[#dfb563]" />
                    <span>Sounds</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Video size={11} className="text-[#dfb563]" />
                    <span>Clips</span>
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Story Packs"
              className="sm:hidden p-2 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/16 text-[#b6a68d] hover:text-[#f4ead5] transition-colors cursor-pointer shrink-0"
            >
              <X size={16} />
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex flex-1 sm:flex-initial items-center rounded-lg bg-[#120f0c] border border-[#e8ce9e]/14 p-0.5 text-xs">
              <button
                type="button"
                data-testid="story-pack-tab-export"
                onClick={() => setTab('export')}
                className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap inline-flex items-center justify-center gap-1.5 ${
                  tab === 'export'
                    ? 'bg-[#dfb563] text-[#120f0c]'
                    : 'text-[#b6a68d] hover:text-[#f4ead5]'
                }`}
              >
                <FileArchive size={13} />
                <span>Export &amp; Publish</span>
              </button>
              <button
                type="button"
                data-testid="story-pack-tab-assets"
                onClick={() => setTab('assets')}
                className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap tabular-nums inline-flex items-center justify-center gap-1.5 ${
                  tab === 'assets'
                    ? 'bg-[#dfb563] text-[#120f0c]'
                    : 'text-[#b6a68d] hover:text-[#f4ead5]'
                }`}
              >
                <ImageIcon size={13} />
                <span>Assets ({allRealmAssets.summary.totalAssets})</span>
              </button>
              <button
                type="button"
                data-testid="story-pack-tab-import"
                onClick={() => setTab('import')}
                className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap inline-flex items-center justify-center gap-1.5 ${
                  tab === 'import'
                    ? 'bg-[#dfb563] text-[#120f0c]'
                    : 'text-[#b6a68d] hover:text-[#f4ead5]'
                }`}
              >
                <Upload size={13} />
                <span>Import</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Story Packs"
              className="hidden sm:inline-flex p-2 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/16 text-[#b6a68d] hover:text-[#f4ead5] transition-colors cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Feedback & Active Pack Bar */}
        {(feedback || activePack) && (
          <div className="px-4 sm:px-5 py-2.5 border-b border-[#e8ce9e]/12 bg-[#16120e] flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
            {feedback ? (
              <div
                data-testid="story-pack-feedback"
                className={`flex items-center gap-1.5 ${
                  feedback.ok ? 'text-[#89c99f]' : 'text-[#f2a6a0]'
                }`}
              >
                {feedback.ok ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
                <span>{feedback.text}</span>
              </div>
            ) : (
              <div className="text-[#cbbca3] flex items-center gap-2 min-w-0">
                <FileJson size={14} className="text-[#dfb563] shrink-0" />
                <span className="truncate">
                  Active Story Pack:{' '}
                  <strong className="text-[#f4ead5]">{activePack?.name}</strong>
                  {activePack?.author ? ` · by ${activePack.author}` : ''}
                </span>
              </div>
            )}

            {activePack &&
              (confirmRestore ? (
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[#dfb563]">Reset to default realm?</span>
                  <button
                    type="button"
                    data-testid="story-pack-confirm-restore-btn"
                    onClick={handleRestoreDefault}
                    className="px-2.5 py-1 rounded-lg bg-[#2d1716] hover:bg-[#3a1d1c] text-[#f4c0bc] border border-[#cf564e]/45 font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Confirm Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmRestore(false)}
                    className="px-2.5 py-1 rounded-lg bg-[#241d17] text-[#cbbca3] border border-[#e8ce9e]/14 cursor-pointer whitespace-nowrap"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  data-testid="story-pack-restore-btn"
                  onClick={() => setConfirmRestore(true)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#241d17] hover:bg-[#2d241c] text-[#cbbca3] hover:text-[#f4ead5] border border-[#e8ce9e]/14 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RotateCcw size={12} />
                  <span>Restore Default Realm</span>
                </button>
              ))}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          {tab === 'export' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="space-y-1">
                  <span className="text-[11px] font-medium text-[#cbbca3]">Story Title</span>
                  <input
                    type="text"
                    data-testid="story-pack-name-input"
                    value={packName}
                    onChange={(e) => setPackName(e.target.value)}
                    placeholder="My Realm Story"
                    className="w-full px-3 py-2 rounded-xl bg-[#120f0c] border border-[#e8ce9e]/16 focus:border-[#dfb563] text-sm text-[#f4ead5] outline-none"
                  />
                </label>

                <div className="grid grid-cols-3 gap-2">
                  <label className="col-span-2 space-y-1">
                    <span className="text-[11px] font-medium text-[#cbbca3]">Author</span>
                    <input
                      type="text"
                      data-testid="story-pack-author-input"
                      value={packAuthor}
                      onChange={(e) => setPackAuthor(e.target.value)}
                      placeholder="Creator Name"
                      className="w-full px-3 py-2 rounded-xl bg-[#120f0c] border border-[#e8ce9e]/16 focus:border-[#dfb563] text-sm text-[#f4ead5] outline-none"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] font-medium text-[#cbbca3]">Version</span>
                    <input
                      type="text"
                      value={packVersion}
                      onChange={(e) => setPackVersion(e.target.value)}
                      placeholder="1.0.0"
                      className="w-full px-3 py-2 rounded-xl bg-[#120f0c] border border-[#e8ce9e]/16 focus:border-[#dfb563] text-sm font-mono text-[#f4ead5] outline-none"
                    />
                  </label>
                </div>
              </div>

              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-[#cbbca3]">
                  Story Synopsis (shown when others import your bundle)
                </span>
                <textarea
                  rows={2}
                  value={packDescription}
                  onChange={(e) => setPackDescription(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#120f0c] border border-[#e8ce9e]/16 focus:border-[#dfb563] text-xs sm:text-sm text-[#f4ead5] outline-none resize-none"
                />
              </label>

              {/* Export Scope Selector */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setExportMode('COMPLETE_STORY')}
                  title="All locations, quests, cinematics, Director sequences, NPCs, items, photos, and sounds"
                  className={`p-3 rounded-xl border text-left transition-colors cursor-pointer space-y-2 ${
                    exportMode === 'COMPLETE_STORY'
                      ? 'bg-[#261d12] border-[#dfb563]/70 text-[#f4ead5]'
                      : 'bg-[#14100d] border-[#e8ce9e]/14 text-[#b6a68d] hover:border-[#e8ce9e]/28'
                  }`}
                >
                  <div className="text-xs font-semibold text-[#f4ead5] flex items-center gap-1.5">
                    <Globe size={13} className="text-[#dfb563]" />
                    <span>Complete Story World</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#b6a68d]">
                    <span className="inline-flex items-center gap-1">
                      <MapPin size={11} className="text-[#dfb563]/80" />
                      <span>World</span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <ScrollText size={11} className="text-[#dfb563]/80" />
                      <span>Quests</span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Film size={11} className="text-[#dfb563]/80" />
                      <span>Scenes</span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <ImageIcon size={11} className="text-[#dfb563]/80" />
                      <span>Art</span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Volume2 size={11} className="text-[#dfb563]/80" />
                      <span>Audio</span>
                    </span>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setExportMode('PATCH')}
                  title="Exports only entities and custom photos/sounds added or edited in the Studio"
                  className={`p-3 rounded-xl border text-left transition-colors cursor-pointer space-y-2 ${
                    exportMode === 'PATCH'
                      ? 'bg-[#261d12] border-[#dfb563]/70 text-[#f4ead5]'
                      : 'bg-[#14100d] border-[#e8ce9e]/14 text-[#b6a68d] hover:border-[#e8ce9e]/28'
                  }`}
                >
                  <div className="text-xs font-semibold text-[#f4ead5] flex items-center gap-1.5">
                    <Pencil size={13} className="text-[#dfb563]" />
                    <span>Editor Changes Only</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#b6a68d]">
                    <span className="inline-flex items-center gap-1">
                      <FileJson size={11} className="text-[#dfb563]/80" />
                      <span>Delta</span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <ImageIcon size={11} className="text-[#dfb563]/80" />
                      <span>Custom Art</span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Volume2 size={11} className="text-[#dfb563]/80" />
                      <span>Custom SFX</span>
                    </span>
                  </div>
                </button>
              </div>

              {/* Asset Extraction & Publishing Options */}
              <div className="p-3.5 rounded-xl bg-[#14100d] border border-[#e8ce9e]/16 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-[#f4ead5] flex items-center gap-2">
                    <FileArchive size={14} className="text-[#dfb563]" />
                    <span>Asset Extraction &amp; Bundling</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab('assets')}
                    className="text-[11px] font-medium text-[#dfb563] hover:text-[#f1cf86] cursor-pointer"
                  >
                    Manage Photos &amp; Sounds →
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <label className="flex items-start gap-2.5 p-2.5 rounded-lg bg-[#1b1612] border border-[#e8ce9e]/12 cursor-pointer">
                    <input
                      type="checkbox"
                      data-testid="story-pack-include-photos-toggle"
                      checked={includeBuiltinPhotos}
                      onChange={(e) => setIncludeBuiltinPhotos(e.target.checked)}
                      className="mt-0.5 accent-[#dfb563]"
                    />
                    <div className="min-w-0">
                      <div className="font-medium text-[#f4ead5]">Extract Realm Photos</div>
                      <div className="text-[10px] text-[#9d8e77] leading-snug">
                        Portraits, biomes, map &amp; lore art alongside custom uploads
                      </div>
                    </div>
                  </label>

                  <label className="flex items-start gap-2.5 p-2.5 rounded-lg bg-[#1b1612] border border-[#e8ce9e]/12 cursor-pointer">
                    <input
                      type="checkbox"
                      data-testid="story-pack-include-sounds-toggle"
                      checked={includeBuiltinSounds}
                      onChange={(e) => setIncludeBuiltinSounds(e.target.checked)}
                      className="mt-0.5 accent-[#dfb563]"
                    />
                    <div className="min-w-0">
                      <div className="font-medium text-[#f4ead5]">Extract Realm Sounds</div>
                      <div className="text-[10px] text-[#9d8e77] leading-snug">
                        {ALL_BUILTIN_SOUND_DESCRIPTORS.length} synthesized .wav SFX &amp; ambient cues + custom clips
                      </div>
                    </div>
                  </label>

                  <label className="flex items-start gap-2.5 p-2.5 rounded-lg bg-[#1b1612] border border-[#e8ce9e]/12 cursor-pointer">
                    <input
                      type="checkbox"
                      data-testid="story-pack-embed-json-toggle"
                      checked={embedAssetsInJson}
                      onChange={(e) => setEmbedAssetsInJson(e.target.checked)}
                      className="mt-0.5 accent-[#dfb563]"
                    />
                    <div className="min-w-0">
                      <div className="font-medium text-[#f4ead5]">Embed in Single JSON</div>
                      <div className="text-[10px] text-[#9d8e77] leading-snug">
                        Include asset files inside Download JSON (self-contained)
                      </div>
                    </div>
                  </label>
                </div>
              </div>

              {/* Designed Data + Extracted Assets Breakdown */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#b6a68d]">
                  <span>Included Designed Data &amp; Extracted Media (Zero Save State)</span>
                  <span className="text-[#dfb563] tabular-nums">
                    {exportCounts.total} entities · {collectedAssets.summary.photos} photos ·{' '}
                    {collectedAssets.summary.sounds} sounds
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2">
                  {summaryStats.map((stat) => (
                    <div
                      key={stat.label}
                      className={`px-3 py-2 rounded-xl border ${
                        stat.highlight
                          ? 'bg-[#211a12] border-[#dfb563]/35'
                          : 'bg-[#120f0c] border-[#e8ce9e]/12'
                      }`}
                    >
                      <div className="text-[10px] text-[#9d8e77] flex items-center gap-1 min-w-0">
                        <span className={stat.highlight ? 'text-[#dfb563] shrink-0' : 'text-[#dfb563]/75 shrink-0'}>
                          {stat.icon}
                        </span>
                        <span className="truncate">{stat.label}</span>
                      </div>
                      <div
                        className={`text-sm font-mono font-semibold tabular-nums mt-0.5 ${
                          stat.highlight ? 'text-[#dfb563]' : 'text-[#f4ead5]'
                        }`}
                      >
                        {stat.value}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Export & Publish Actions */}
              <div className="pt-3 border-t border-[#e8ce9e]/12 flex flex-wrap items-center justify-between gap-2.5">
                <span className="text-[11px] text-[#9d8e77]">
                  Bundle (.zip) includes <span className="font-mono text-[#cbbca3]">story.json</span>
                  {', '}
                  <span className="font-mono text-[#cbbca3]">manifest.json</span>
                  {', and '}
                  <span className="font-mono text-[#cbbca3]">assets/</span> folders.
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid="story-pack-copy-btn"
                    onClick={() => void handleCopyJson()}
                    className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#241d17] hover:bg-[#2d241c] border border-[#e8ce9e]/18 text-xs font-medium text-[#f4ead5] flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Copy size={14} className="text-[#dfb563]" />
                    <span>Copy JSON</span>
                  </button>
                  <button
                    type="button"
                    data-testid="story-pack-download-btn"
                    onClick={() => void handleDownloadJsonExport()}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-[#241d17] hover:bg-[#2d241c] border border-[#dfb563]/40 text-xs font-medium text-[#f4ead5] flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Download size={14} className="text-[#dfb563]" />
                    <span>Download JSON</span>
                  </button>
                  <button
                    type="button"
                    data-testid="story-pack-download-zip-btn"
                    disabled={isExportingZip}
                    onClick={() => void handlePublishZipBundle()}
                    className="min-h-[42px] px-5 py-2 rounded-xl bg-[#dfb563] hover:bg-[#ecc981] disabled:opacity-60 text-[#120f0c] font-semibold text-xs flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {isExportingZip ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <FileArchive size={14} />
                    )}
                    <span>{isExportingZip ? 'Packaging Assets...' : 'Publish Bundle (.zip)'}</span>
                  </button>
                </div>
              </div>
            </>
          )}

          {tab === 'assets' && (
            <>
              <input
                ref={uploadPhotoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handleUploadCustomPhoto}
                className="hidden"
              />
              <input
                ref={uploadSoundInputRef}
                type="file"
                accept="audio/mpeg,audio/wav,audio/ogg,audio/mp4,audio/webm,.mp3,.wav,.ogg,.m4a"
                onChange={handleUploadCustomSound}
                className="hidden"
              />

              {/* Add Custom Photo / Sound Dock */}
              <div className="p-4 rounded-xl bg-[#14100d] border border-[#e8ce9e]/16 grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                <div className="p-3 rounded-xl bg-[#1b1612] border border-[#e8ce9e]/12 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#f4ead5] flex items-center gap-1.5">
                      <ImageIcon size={14} className="text-[#dfb563]" />
                      <span>Add Custom Photo / Art</span>
                    </div>
                    <p className="text-[11px] text-[#9d8e77] mt-0.5">
                      Upload scenes or portraits (.jpg, .png, .webp) to bundle &amp; use in Studio.
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="story-pack-upload-photo-btn"
                    onClick={() => uploadPhotoInputRef.current?.click()}
                    className="min-h-[38px] px-3.5 py-2 rounded-xl bg-[#241d17] hover:bg-[#2d241c] border border-[#dfb563]/45 text-xs font-semibold text-[#dfb563] flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Upload size={13} />
                    <span>Add Photo</span>
                  </button>
                </div>

                <div className="p-3 rounded-xl bg-[#1b1612] border border-[#e8ce9e]/12 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="text-xs font-semibold text-[#f4ead5] flex items-center gap-1.5">
                      <Music size={14} className="text-[#dfb563]" />
                      <span>Add Custom Sound (.mp3 / .wav / .ogg)</span>
                    </div>
                    <select
                      aria-label="Sound slot binding"
                      value={newSoundSlot}
                      onChange={(e) => setNewSoundSlot(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/16 text-[11px] text-[#f4ead5] outline-none"
                    >
                      {SOUND_SLOT_OPTIONS.map((opt) => (
                        <option key={opt.value || 'standalone'} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    data-testid="story-pack-upload-sound-btn"
                    onClick={() => uploadSoundInputRef.current?.click()}
                    className="min-h-[38px] px-3.5 py-2 rounded-xl bg-[#241d17] hover:bg-[#2d241c] border border-[#dfb563]/45 text-xs font-semibold text-[#dfb563] flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Upload size={13} />
                    <span>Add Sound</span>
                  </button>
                </div>
              </div>

              {/* Filter Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs">
                  {(
                    [
                      { id: 'all', label: `All (${allRealmAssets.summary.totalAssets})` },
                      { id: 'photos', label: `Photos (${allRealmAssets.summary.photos})` },
                      { id: 'sounds', label: `Sounds (${allRealmAssets.summary.sounds})` },
                      {
                        id: 'custom',
                        label: `Custom (${
                          allRealmAssets.summary.customPhotos + allRealmAssets.summary.customSounds
                        })`,
                      },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setAssetFilter(f.id)}
                      className={`px-3 py-1.5 rounded-lg border font-medium transition-colors cursor-pointer tabular-nums whitespace-nowrap ${
                        assetFilter === f.id
                          ? 'bg-[#261d12] border-[#dfb563]/70 text-[#f4ead5]'
                          : 'bg-[#120f0c] border-[#e8ce9e]/12 text-[#b6a68d] hover:text-[#f4ead5]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <span className="text-[11px] text-[#9d8e77]">
                  Every listed file is extracted to <span className="font-mono text-[#cbbca3]">assets/</span> on publish
                </span>
              </div>

              {/* Asset Inventory Grid */}
              <div
                data-testid="story-pack-assets-grid"
                className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
              >
                {filteredAssets.length === 0 ? (
                  <div className="sm:col-span-2 p-6 rounded-xl bg-[#120f0c] border border-[#e8ce9e]/12 text-center text-xs text-[#9d8e77]">
                    No custom assets added yet. Upload a photo or sound above to bundle it with your story.
                  </div>
                ) : (
                  filteredAssets.map((entry) => {
                    const isPhoto =
                      entry.kind === 'portrait' ||
                      entry.kind === 'background' ||
                      entry.kind === 'map' ||
                      entry.kind === 'illustration';
                    const isPlaying = playingAssetId === entry.id;
                    const thumbSrc = isPhoto ? entry.dataUrl || entry.sourceUrl : undefined;

                    return (
                      <div
                        key={entry.id}
                        className="p-2.5 rounded-xl bg-[#120f0c] border border-[#e8ce9e]/12 flex items-center gap-3 min-w-0"
                      >
                        {isPhoto && thumbSrc ? (
                          <img
                            src={thumbSrc}
                            alt={entry.label}
                            className="w-12 h-12 rounded-lg object-cover border border-[#e8ce9e]/16 shrink-0 bg-[#1b1612]"
                          />
                        ) : (
                          <button
                            type="button"
                            aria-label={isPlaying ? `Stop ${entry.label}` : `Play ${entry.label}`}
                            onClick={() => handlePlaySoundAsset(entry)}
                            className={`w-12 h-12 rounded-lg border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                              isPlaying
                                ? 'bg-[#dfb563] border-[#dfb563] text-[#120f0c]'
                                : 'bg-[#1b1612] border-[#dfb563]/35 text-[#dfb563] hover:bg-[#261d12]'
                            }`}
                          >
                            {isPlaying ? <Square size={15} /> : <Play size={16} />}
                          </button>
                        )}

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-xs font-semibold text-[#f4ead5] truncate">
                              {entry.label}
                            </span>
                            {entry.origin === 'custom' && (
                              <span className="text-[10px] font-mono text-[#dfb563] shrink-0">
                                Custom
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] font-mono text-[#9d8e77] truncate mt-0.5">
                            {entry.path}
                            {entry.sizeBytes ? ` · ${formatBytes(entry.sizeBytes)}` : ''}
                          </div>
                        </div>

                        {entry.origin === 'custom' && (
                          <button
                            type="button"
                            aria-label={`Remove ${entry.label}`}
                            onClick={() => handleDeleteCustomAsset(entry)}
                            className="p-2 rounded-lg bg-[#1b1612] hover:bg-[#2d1716] border border-[#e8ce9e]/12 hover:border-[#cf564e]/40 text-[#9d8e77] hover:text-[#f2a6a0] transition-colors cursor-pointer shrink-0"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </>
          )}

          {tab === 'import' && (
            <>
              <input
                ref={importFileInputRef}
                type="file"
                accept=".zip,.json,application/zip,application/x-zip-compressed,application/json"
                onChange={(e) => void handleImportFileChange(e)}
                className="hidden"
              />

              <div className="p-4 rounded-xl bg-[#120f0c] border border-dashed border-[#dfb563]/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-serif font-semibold text-[#f4ead5]">
                    Load a Published Story Bundle (.zip) or Story Pack (.json)
                  </div>
                  <p className="text-xs text-[#b6a68d] mt-0.5">
                    Select a <span className="font-mono text-[#dfb563]">.dungeonstory.zip</span>{' '}
                    (with extracted photos &amp; sounds) or a{' '}
                    <span className="font-mono text-[#dfb563]">.dungeonstory.json</span> file to
                    preview before installing.
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="story-pack-choose-file-btn"
                  disabled={isReadingImport}
                  onClick={() => importFileInputRef.current?.click()}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#241d17] hover:bg-[#2d241c] border border-[#dfb563]/45 text-xs font-semibold text-[#dfb563] flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {isReadingImport ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Upload size={14} />
                  )}
                  <span>{isReadingImport ? 'Reading Bundle...' : 'Choose .zip or .json'}</span>
                </button>
              </div>

              {importedFilename && (
                <div className="text-xs text-[#cbbca3] flex items-center gap-2">
                  <FileArchive size={13} className="text-[#dfb563]" />
                  <span>
                    Loaded file: <strong className="text-[#f4ead5]">{importedFilename}</strong>
                  </span>
                </div>
              )}

              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-[#cbbca3]">
                  Or Paste Story Pack JSON Directly
                </span>
                <textarea
                  rows={4}
                  data-testid="story-pack-json-input"
                  value={rawImportJson}
                  onChange={(e) => handleInspectRaw(e.target.value)}
                  placeholder='{"format": "dungeon-agent-story-pack", "schemaVersion": 3, ...}'
                  className="w-full px-3 py-2 rounded-xl bg-[#120f0c] border border-[#e8ce9e]/16 focus:border-[#dfb563] text-xs font-mono text-[#e6dac3] outline-none resize-y"
                />
              </label>

              {/* Validation & Preview Card */}
              {preview &&
                (preview.ok && preview.manifest && preview.counts ? (
                  <div
                    data-testid="story-pack-import-preview"
                    className="p-4 rounded-xl bg-[#221b14] border border-[#dfb563]/45 space-y-3"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div>
                        <div className="text-[10px] font-mono text-[#59a976]">
                          Valid{' '}
                          {preview.format === 'story-bundle-zip'
                            ? 'Story Bundle (.zip)'
                            : 'Story Pack (.json)'}{' '}
                          ·{' '}
                          {preview.manifest.mode === 'COMPLETE_STORY' ? 'Complete Story' : 'Patch'}{' '}
                          · v{preview.manifest.version}
                        </div>
                        <h3 className="font-serif font-semibold text-base text-[#f4ead5] mt-0.5">
                          {preview.manifest.name}
                        </h3>
                        <p className="text-xs text-[#b6a68d] mt-0.5">
                          by {preview.manifest.author} — {preview.manifest.description}
                        </p>
                      </div>
                      <span className="font-mono text-xs text-[#dfb563] tabular-nums">
                        {preview.counts.total} entities
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-mono text-[#cbbca3] tabular-nums pt-2 border-t border-[#e8ce9e]/12">
                      <span>{preview.counts.locations} Locations</span>
                      <span>{preview.counts.quests} Quests</span>
                      <span>{preview.counts.narratives} Narratives</span>
                      <span>{preview.counts.storyNodes} Story Nodes</span>
                      <span>{preview.counts.factions} Factions</span>
                      <span>{preview.counts.agents} NPCs/Cards</span>
                      <span>{preview.counts.items} Items</span>
                    </div>

                    {preview.assetSummary && preview.assetSummary.totalAssets > 0 && (
                      <div
                        data-testid="story-pack-import-assets-summary"
                        className="pt-2 border-t border-[#e8ce9e]/12 space-y-2"
                      >
                        <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono text-[#dfb563] tabular-nums">
                          <span className="inline-flex items-center gap-1.5">
                            <ImageIcon size={12} />
                            <span>
                              {preview.assetSummary.photos} Photos &amp; Art
                              {preview.assetSummary.customPhotos > 0
                                ? ` (${preview.assetSummary.customPhotos} custom)`
                                : ''}
                            </span>
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <Volume2 size={12} />
                            <span>
                              {preview.assetSummary.sounds} Sounds &amp; Audio
                              {preview.assetSummary.customSounds > 0
                                ? ` (${preview.assetSummary.customSounds} custom)`
                                : ''}
                            </span>
                          </span>
                        </div>
                        {previewPhotos.length > 0 && (
                          <div className="flex items-center gap-2 overflow-x-auto pb-1">
                            {previewPhotos.map((p) => (
                              <img
                                key={p.id}
                                src={p.dataUrl || p.sourceUrl}
                                alt={p.label}
                                title={p.label}
                                className="w-11 h-11 rounded-lg object-cover border border-[#e8ce9e]/18 shrink-0"
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="flex justify-end pt-1">
                      <button
                        type="button"
                        data-testid="story-pack-install-btn"
                        onClick={handleInstallPack}
                        className="min-h-[42px] px-5 py-2 rounded-xl bg-[#dfb563] hover:bg-[#ecc981] text-[#120f0c] font-semibold text-xs flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <CheckCircle2 size={14} />
                        <span>Install Story Pack</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    data-testid="story-pack-import-error"
                    className="p-3.5 rounded-xl bg-[#2a1715] border border-[#cf564e]/45 text-xs text-[#f2a6a0] flex items-start gap-2"
                  >
                    <AlertCircle size={15} className="shrink-0 mt-0.5" />
                    <span>{preview.error}</span>
                  </div>
                ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
