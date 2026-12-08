import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  Download,
  FileArchive,
  FileJson,
  FolderPlus,
  Loader2,
  LogIn,
  LogOut,
  Music,
  Pencil,
  Play,
  RotateCcw,
  Trash2,
  Upload,
  User,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import {
  DEFAULT_STORY_PACK_ID,
  NewPackTemplate,
  StoryPackLibraryEntry,
  storyPackLibraryService,
} from '../services/storyPackLibraryService';
import {
  StoryPackInspectionResult,
  buildStoryPackFile,
  buildStoryPackFilename,
  inspectStoryPackJson,
} from '../services/storyPackService';
import {
  buildStoryBundleZip,
  inspectStoryBundleZip,
} from '../services/storyAssetBundleService';
import { SaveProfileSummary, storageService } from '../services/storageService';
import { assetService, GENERATED_ASSETS } from '../services/assetService';
import { audioService } from '../services/audioService';
import {
  RETRO_MENU_TRACKS,
  RetroMenuMusicSnapshot,
  retroMenuMusicEngine,
} from '../services/retroMenuMusicEngine';
import { useAuth } from '../context/AuthContext';

interface StoryPackLibraryProps {
  activePackId: string;
  packVersion: number;
  isMusicMuted?: boolean;
  onToggleMenuMusic?: () => void;
  onOpenAuth: () => void;
  onOpenPackMenu: (packId: string) => Promise<void>;
  onEditPackStudio: (packId: string) => Promise<void>;
  onLibraryMutated: () => void;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function summarizePackSaves(summaries: SaveProfileSummary[]): {
  count: number;
  line: string;
} {
  const occupied = summaries.filter((s) => !s.isEmpty);
  if (occupied.length === 0) {
    return { count: 0, line: 'No saves yet · 3 empty slots' };
  }
  const latest = [...occupied].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))[0];
  const heroLabel = `${latest.characterName || 'Hero'} Lv.${latest.level || 1}`;
  const countLabel = occupied.length === 1 ? '1 save' : `${occupied.length} saves`;
  return {
    count: occupied.length,
    line: `${countLabel} · ${heroLabel}${latest.locationName ? ` · ${latest.locationName}` : ''}`,
  };
}

export const StoryPackLibrary: React.FC<StoryPackLibraryProps> = ({
  activePackId,
  packVersion,
  isMusicMuted = false,
  onToggleMenuMusic,
  onOpenAuth,
  onOpenPackMenu,
  onEditPackStudio,
  onLibraryMutated,
}) => {
  const { account, cloudSyncState, profilesVersion, signOutAccount } = useAuth();
  const [musicSnapshot, setMusicSnapshot] = useState<RetroMenuMusicSnapshot>(() =>
    retroMenuMusicEngine.getSnapshot()
  );
  const [packs, setPacks] = useState<StoryPackLibraryEntry[]>(() =>
    storyPackLibraryService.listPacks()
  );
  const [busyPackId, setBusyPackId] = useState<string | null>(null);
  const [exportingPackId, setExportingPackId] = useState<string | null>(null);
  const [drawer, setDrawer] = useState<'none' | 'create' | 'import'>('none');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Create form state
  const [newName, setNewName] = useState('');
  const [newAuthor, setNewAuthor] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newTemplate, setNewTemplate] = useState<NewPackTemplate>('DEFAULT_COPY');
  const [createError, setCreateError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  // Import panel state
  const [rawImportJson, setRawImportJson] = useState('');
  const [importFilename, setImportFilename] = useState<string | null>(null);
  const [importPreview, setImportPreview] = useState<StoryPackInspectionResult | null>(null);
  const [isReadingImport, setIsReadingImport] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const importFileInputRef = useRef<HTMLInputElement | null>(null);

  // Inline card edit & confirm states
  const [editingMetaId, setEditingMetaId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editAuthor, setEditAuthor] = useState('');
  const [editVersion, setEditVersion] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    packId: string;
    type: 'delete' | 'reset';
  } | null>(null);

  useEffect(() => {
    setMusicSnapshot(retroMenuMusicEngine.getSnapshot());
    return retroMenuMusicEngine.subscribe(setMusicSnapshot);
  }, []);

  useEffect(() => {
    setPacks(storyPackLibraryService.listPacks());
  }, [activePackId, packVersion, profilesVersion]);

  useEffect(() => {
    return storyPackLibraryService.subscribe(() => {
      setPacks(storyPackLibraryService.listPacks());
    });
  }, []);

  const packSaveSummaries = useMemo(() => {
    void profilesVersion;
    void packVersion;
    const map: Record<string, { count: number; line: string }> = {};
    packs.forEach((pack) => {
      const summaries = storageService.getAllProfileSummariesForPack(pack.id);
      map[pack.id] = summarizePackSaves(summaries);
    });
    return map;
  }, [packs, profilesVersion, packVersion]);

  const showToast = (ok: boolean, text: string) => {
    setFeedback({ ok, text });
    window.setTimeout(() => {
      setFeedback((prev) => (prev?.text === text ? null : prev));
    }, 5000);
  };

  const handleOpenPack = async (packId: string) => {
    if (busyPackId) return;
    audioService.playUiSound('click');
    setBusyPackId(packId);
    try {
      await onOpenPackMenu(packId);
    } catch {
      showToast(false, 'Unable to open selected story pack.');
    } finally {
      setBusyPackId(null);
    }
  };

  const handleEditPack = async (packId: string) => {
    if (busyPackId) return;
    audioService.playUiSound('click');
    setBusyPackId(packId);
    try {
      await onEditPackStudio(packId);
    } catch {
      showToast(false, 'Unable to open story pack in Editor Studio.');
    } finally {
      setBusyPackId(null);
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = newName.trim();
    if (!trimmedName) {
      setCreateError('Please enter a name for the new story pack.');
      return;
    }
    setCreateError(null);
    setIsCreating(true);
    audioService.playUiSound('click');
    try {
      const created = await storyPackLibraryService.createPack({
        name: trimmedName,
        author: newAuthor.trim() || account?.username || 'Realm Creator',
        description: newDescription.trim(),
        template: newTemplate,
        activate: false,
      });
      setPacks(storyPackLibraryService.listPacks());
      onLibraryMutated();
      setNewName('');
      setNewAuthor('');
      setNewDescription('');
      setNewTemplate('DEFAULT_COPY');
      setDrawer('none');
      showToast(true, `Created "${created.manifest.name}" in your Story Packs Library.`);
    } catch {
      setCreateError('Could not create story pack. Please try again.');
    } finally {
      setIsCreating(false);
    }
  };

  const handleImportFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setIsReadingImport(true);
    setImportFilename(file.name);
    try {
      const isZip =
        file.name.toLowerCase().endsWith('.zip') ||
        file.type === 'application/zip' ||
        file.type === 'application/x-zip-compressed';
      if (isZip) {
        const buffer = await file.arrayBuffer();
        const result = await inspectStoryBundleZip(buffer);
        setRawImportJson('');
        setImportPreview(result);
      } else {
        const text = await file.text();
        setRawImportJson(text);
        setImportPreview(inspectStoryPackJson(text));
      }
    } catch {
      setImportPreview({ ok: false, error: 'Unable to read the selected file.' });
    } finally {
      setIsReadingImport(false);
    }
  };

  const handleRawJsonChange = (raw: string) => {
    setRawImportJson(raw);
    setImportFilename(null);
    if (!raw.trim()) {
      setImportPreview(null);
      return;
    }
    setImportPreview(inspectStoryPackJson(raw));
  };

  const handleConfirmImport = async (openImmediately: boolean) => {
    if (!importPreview || !importPreview.ok || isImporting) return;
    setIsImporting(true);
    audioService.playUiSound('click');
    try {
      const res = await storyPackLibraryService.importPackFromInspection(importPreview, {
        activate: false,
      });
      if (!res.ok || !res.entry) {
        showToast(false, res.error || 'Could not import story pack.');
        return;
      }
      setPacks(storyPackLibraryService.listPacks());
      onLibraryMutated();
      setRawImportJson('');
      setImportFilename(null);
      setImportPreview(null);
      setDrawer('none');
      if (openImmediately) {
        await onOpenPackMenu(res.entry.id);
      } else {
        showToast(true, `Imported "${res.entry.manifest.name}" into your Story Packs Library.`);
      }
    } catch {
      showToast(false, 'Import failed unexpectedly.');
    } finally {
      setIsImporting(false);
    }
  };

  const handleExportPack = async (pack: StoryPackLibraryEntry, format: 'zip' | 'json') => {
    if (exportingPackId) return;
    setExportingPackId(`${pack.id}:${format}`);
    audioService.playUiSound('click');
    try {
      const sourceData = await storyPackLibraryService.getPackCompleteData(pack.id);
      const baseOptions = {
        name: pack.manifest.name,
        author: pack.manifest.author,
        version: pack.manifest.version,
        description: pack.manifest.description,
        mode: 'COMPLETE_STORY' as const,
        tags: pack.manifest.tags,
        sourceData,
      };
      if (format === 'zip') {
        const built = await buildStoryBundleZip({
          ...baseOptions,
          includeBuiltinPhotos: true,
          includeBuiltinSounds: true,
        });
        triggerBlobDownload(new Blob([built.zipBytes as BlobPart], { type: 'application/zip' }), built.filename);
        showToast(true, `Exported ${built.filename}.`);
      } else {
        const packFile = buildStoryPackFile(baseOptions);
        const filename = buildStoryPackFilename(pack.manifest.name);
        triggerBlobDownload(
          new Blob([JSON.stringify(packFile, null, 2)], { type: 'application/json' }),
          filename
        );
        showToast(true, `Exported ${filename}.`);
      }
    } catch {
      showToast(false, `Unable to export "${pack.manifest.name}".`);
    } finally {
      setExportingPackId(null);
    }
  };

  const beginEditMeta = (pack: StoryPackLibraryEntry) => {
    audioService.playUiSound('click');
    setConfirmAction(null);
    setEditingMetaId(pack.id);
    setEditName(pack.manifest.name);
    setEditAuthor(pack.manifest.author);
    setEditVersion(pack.manifest.version);
    setEditDescription(pack.manifest.description);
    setEditError(null);
  };

  const handleSaveMeta = async (packId: string) => {
    if (!editName.trim()) {
      setEditError('Story pack name cannot be empty.');
      return;
    }
    audioService.playUiSound('click');
    try {
      await storyPackLibraryService.updatePackMetadata(packId, {
        name: editName.trim(),
        author: editAuthor.trim(),
        version: editVersion.trim(),
        description: editDescription.trim(),
      });
      setEditingMetaId(null);
      setEditError(null);
      setPacks(storyPackLibraryService.listPacks());
      onLibraryMutated();
      showToast(true, 'Updated story pack details.');
    } catch {
      setEditError('Unable to save changes.');
    }
  };

  const handleDuplicate = async (pack: StoryPackLibraryEntry) => {
    audioService.playUiSound('click');
    try {
      const copy = await storyPackLibraryService.duplicatePack(pack.id);
      setPacks(storyPackLibraryService.listPacks());
      onLibraryMutated();
      showToast(true, `Duplicated "${pack.manifest.name}" as "${copy.manifest.name}".`);
    } catch {
      showToast(false, 'Unable to duplicate story pack.');
    }
  };

  const handleConfirmDeleteOrReset = async (pack: StoryPackLibraryEntry, type: 'delete' | 'reset') => {
    audioService.playUiSound('click');
    setConfirmAction(null);
    try {
      if (type === 'delete') {
        const res = await storyPackLibraryService.deletePack(pack.id);
        setPacks(storyPackLibraryService.listPacks());
        if (res.switchedToId) {
          onLibraryMutated();
        }
        showToast(true, `Deleted "${pack.manifest.name}" and its isolated saves.`);
      } else {
        await storyPackLibraryService.resetBuiltInDefaultPack();
        setPacks(storyPackLibraryService.listPacks());
        onLibraryMutated();
        showToast(true, `Restored "${pack.manifest.name}" to built-in realm defaults.`);
      }
    } catch {
      showToast(false, type === 'delete' ? 'Could not delete pack.' : 'Could not reset pack.');
    }
  };

  return (
    <div
      data-testid="story-pack-library"
      className="h-full w-full bg-[#120f0c] flex flex-col relative overflow-y-auto px-4 sm:px-8 py-6"
    >
      {/* Subtle Engine Backdrop */}
      <div
        className="fixed inset-0 bg-cover bg-center opacity-25 pointer-events-none"
        style={{ backgroundImage: `url("${GENERATED_ASSETS.realmBackdrop}")` }}
      />
      <div className="fixed inset-0 bg-gradient-to-b from-[#0d0a08]/88 via-[#120f0c]/82 to-[#0d0a08]/96 pointer-events-none" />

      <div className="relative z-10 w-full max-w-6xl mx-auto flex flex-col flex-1">
        {/* Top Bar: Dungeon Agent Engine Wordmark + Music & Account */}
        <header className="w-full flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-[#e8ce9e]/12">
          <div className="flex items-center gap-3 min-w-0">
            <svg
              width="28"
              height="28"
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
              shapeRendering="crispEdges"
              className="shrink-0"
            >
              <rect x="7" y="1" width="2" height="2" fill="#dfb563" />
              <rect x="5" y="3" width="2" height="2" fill="#dfb563" />
              <rect x="9" y="3" width="2" height="2" fill="#dfb563" />
              <rect x="3" y="5" width="2" height="2" fill="#dfb563" />
              <rect x="11" y="5" width="2" height="2" fill="#dfb563" />
              <rect x="1" y="7" width="2" height="2" fill="#f7dc9c" />
              <rect x="13" y="7" width="2" height="2" fill="#f7dc9c" />
              <rect x="3" y="9" width="2" height="2" fill="#b88836" />
              <rect x="11" y="9" width="2" height="2" fill="#b88836" />
              <rect x="5" y="11" width="2" height="2" fill="#b88836" />
              <rect x="9" y="11" width="2" height="2" fill="#b88836" />
              <rect x="7" y="13" width="2" height="2" fill="#8f6722" />
              <rect x="6" y="6" width="4" height="4" fill="#f7dc9c" />
              <rect x="7" y="7" width="2" height="2" fill="#cf564e" />
            </svg>
            <div className="flex items-baseline gap-2.5 min-w-0">
              <span
                data-testid="library-engine-wordmark"
                className="font-serif font-bold text-base sm:text-lg text-[#f4ead5] tracking-tight whitespace-nowrap"
              >
                Side Story
              </span>
              <span className="text-[#70624f]" aria-hidden="true">·</span>
              <span className="text-xs text-[#dfb563]/90 whitespace-nowrap">
                Your RPG Making Framework
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              data-testid="library-music-toggle-btn"
              aria-pressed={!isMusicMuted && musicSnapshot.status === 'playing'}
              aria-label={
                isMusicMuted
                  ? 'Unmute Menu Music'
                  : musicSnapshot.waitingForInteraction
                    ? 'Play Menu Music'
                    : 'Mute Menu Music'
              }
              onClick={() => {
                if (!isMusicMuted && musicSnapshot.waitingForInteraction) {
                  retroMenuMusicEngine.unlockFromUserGesture();
                  return;
                }
                if (onToggleMenuMusic) onToggleMenuMusic();
              }}
              className={`inline-flex items-center gap-2 text-xs bg-[#1b1612]/90 hover:bg-[#241d17] rounded-xl px-3.5 py-2 transition-colors cursor-pointer whitespace-nowrap shadow-sm ${
                isMusicMuted
                  ? 'text-[#9d8e77] hover:text-[#ddd0b8]'
                  : 'text-[#f4ead5]'
              }`}
            >
              {isMusicMuted ? (
                <VolumeX size={13} className="text-[#9d8e77] shrink-0" />
              ) : (
                <Music size={13} className="text-[#dfb563] shrink-0" />
              )}
              <span className="font-medium">
                {isMusicMuted
                  ? 'Music Muted'
                  : musicSnapshot.waitingForInteraction
                    ? 'Play Music'
                    : RETRO_MENU_TRACKS[musicSnapshot.trackId].shortLabel}
              </span>
            </button>

            {account ? (
              <div className="flex items-center gap-3 text-xs text-[#ddd0b8] bg-[#1b1612]/90 rounded-xl px-3.5 py-2 shadow-sm">
                <div className="flex items-center gap-2 min-w-0">
                  <User size={13} className="text-[#dfb563] shrink-0" />
                  <span className="font-medium text-[#f4ead5] truncate max-w-[140px]">
                    {account.username}
                  </span>
                  <span className="text-[#70624f]" aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-[11px] text-[#b6a68d] whitespace-nowrap">
                    <Cloud size={12} className="text-[#59a976]" />
                    {cloudSyncState === 'syncing'
                      ? 'Syncing'
                      : cloudSyncState === 'error'
                        ? 'Local Cache'
                        : 'Synced'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    audioService.playUiSound('click');
                    void signOutAccount();
                  }}
                  className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#b6a68d] hover:text-[#f4ead5] pl-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <LogOut size={12} />
                  <span>Sign Out</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-3 text-xs text-[#b6a68d] bg-[#1b1612]/90 rounded-xl px-3.5 py-2 shadow-sm">
                <span className="whitespace-nowrap">Guest Mode</span>
                <button
                  type="button"
                  onClick={() => {
                    audioService.playUiSound('click');
                    onOpenAuth();
                  }}
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#dfb563] hover:text-[#ecc981] pl-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <LogIn size={12} />
                  <span>Sign In</span>
                </button>
              </div>
            )}
          </div>
        </header>

        {/* Hero Row */}
        <section className="pt-7 pb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <h1
              className="text-2xl sm:text-4xl font-serif font-bold tracking-tight text-[#f4ead5] leading-tight"
              style={{ textWrap: 'balance' }}
            >
              Story Packs Library
            </h1>
            <p className="text-xs sm:text-sm text-[#b6a68d] leading-relaxed">
              Select a story world to launch its main screen, saves, and editor materials — or build, import, and export new packs with Side Story.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              data-testid="library-import-btn"
              onClick={() => {
                audioService.playUiSound('click');
                setDrawer((cur) => (cur === 'import' ? 'none' : 'import'));
              }}
              aria-expanded={drawer === 'import'}
              className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shadow-sm ${
                drawer === 'import'
                  ? 'bg-[#2a2117] text-[#dfb563]'
                  : 'bg-[#1b1612] hover:bg-[#241d17] text-[#ddd0b8] hover:text-[#f4ead5]'
              }`}
            >
              <Upload size={14} className="text-[#dfb563]" />
              <span>Import Pack</span>
            </button>

            <button
              type="button"
              data-testid="library-new-pack-btn"
              onClick={() => {
                audioService.playUiSound('click');
                setCreateError(null);
                setDrawer((cur) => (cur === 'create' ? 'none' : 'create'));
              }}
              aria-expanded={drawer === 'create'}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#dfb563] hover:bg-[#ecc981] text-[#120f0c] text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shadow-md"
            >
              <FolderPlus size={14} />
              <span>New Story Pack</span>
            </button>
          </div>
        </section>

        {/* Feedback Toast Banner */}
        {feedback && (
          <div
            role="status"
            data-testid="library-feedback"
            className={`mb-5 px-4 py-3 rounded-xl text-xs flex items-center justify-between gap-3 shadow-md ${
              feedback.ok
                ? 'bg-[#1b221c] text-[#c9ebd3]'
                : 'bg-[#261615] text-[#f4c6c3]'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {feedback.ok ? (
                <CheckCircle2 size={14} className="text-[#59a976] shrink-0" />
              ) : (
                <AlertCircle size={14} className="text-[#cf564e] shrink-0" />
              )}
              <span className="truncate">{feedback.text}</span>
            </div>
            <button
              type="button"
              aria-label="Dismiss message"
              onClick={() => setFeedback(null)}
              className="text-current opacity-70 hover:opacity-100 cursor-pointer shrink-0"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* Create New Story Pack Drawer */}
        {drawer === 'create' && (
          <form
            data-testid="library-create-form"
            onSubmit={handleCreateSubmit}
            className="mb-6 bg-[#1b1612] border border-[#dfb563]/35 rounded-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#e8ce9e]/12">
              <div>
                <h2 className="text-base font-serif font-semibold text-[#f4ead5]">
                  Create New Story Pack
                </h2>
                <p className="text-xs text-[#9d8e77] mt-0.5">
                  Starts with its own 3 save slots and isolated Side Story Studio materials.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close create panel"
                onClick={() => setDrawer('none')}
                className="p-1.5 rounded-lg text-[#9d8e77] hover:text-[#f4ead5] hover:bg-[#241d17] cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-medium text-[#9d8e77]">Quick Presets:</span>
              <button
                type="button"
                data-testid="preset-gotham-btn"
                onClick={() => {
                  audioService.playUiSound('click');
                  setNewName('Gotham: Nocturne of Shadows');
                  setNewAuthor('Dark Knight Chronicles');
                  setNewDescription(
                    'Six-district Gotham noir thriller with branching doctrines, high-stakes quests, animated cinematics, and devastating consequences.'
                  );
                  setNewTemplate('DEFAULT_COPY');
                  setCreateError(null);
                }}
                className="px-2.5 py-1 rounded-lg bg-[#241d17] hover:bg-[#31271e] border border-[#dfb563]/30 text-[11px] font-semibold text-[#ecc981] transition-colors cursor-pointer"
              >
                Batman · Gotham: Nocturne of Shadows
              </button>
              <button
                type="button"
                data-testid="preset-mario-btn"
                onClick={() => {
                  audioService.playUiSound('click');
                  setNewName('Super Mario: Star Kingdom');
                  setNewAuthor('Mushroom Kingdom Tales');
                  setNewDescription(
                    'Adventure across Toad Town and Bowser’s Fortress to rescue the Grand Power Star.'
                  );
                  setNewTemplate('DEFAULT_COPY');
                  setCreateError(null);
                }}
                className="px-2.5 py-1 rounded-lg bg-[#241d17] hover:bg-[#31271e] border border-[#e8ce9e]/18 text-[11px] font-medium text-[#ddd0b8] transition-colors cursor-pointer"
              >
                Super Mario: Star Kingdom
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="new-pack-name"
                  className="block text-xs font-medium text-[#ddd0b8]"
                >
                  Story Pack Title
                </label>
                <input
                  id="new-pack-name"
                  data-testid="create-pack-name-input"
                  type="text"
                  value={newName}
                  onChange={(e) => {
                    setNewName(e.target.value);
                    if (createError) setCreateError(null);
                  }}
                  placeholder="e.g. Ashes of Valen"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#120f0c] border border-[#e8ce9e]/18 text-sm text-[#f4ead5] placeholder:text-[#70624f] focus:outline-none focus:border-[#dfb563]"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="new-pack-author"
                  className="block text-xs font-medium text-[#ddd0b8]"
                >
                  Author
                </label>
                <input
                  id="new-pack-author"
                  data-testid="create-pack-author-input"
                  type="text"
                  value={newAuthor}
                  onChange={(e) => setNewAuthor(e.target.value)}
                  placeholder={account?.username || 'Realm Creator'}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#120f0c] border border-[#e8ce9e]/18 text-sm text-[#f4ead5] placeholder:text-[#70624f] focus:outline-none focus:border-[#dfb563]"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="new-pack-template"
                  className="block text-xs font-medium text-[#ddd0b8]"
                >
                  Starting Materials
                </label>
                <select
                  id="new-pack-template"
                  data-testid="create-pack-template-select"
                  value={newTemplate}
                  onChange={(e) => setNewTemplate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#120f0c] border border-[#e8ce9e]/18 text-sm text-[#f4ead5] focus:outline-none focus:border-[#dfb563]"
                >
                  <option value="DEFAULT_COPY">Clone Built-in Tymeria World</option>
                  <option value="BLANK">Blank Starter World (1 Hub + Guide)</option>
                  {packs
                    .filter((p) => !p.isBuiltIn)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        Clone "{p.manifest.name}"
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="new-pack-description"
                className="block text-xs font-medium text-[#ddd0b8]"
              >
                Synopsis
              </label>
              <input
                id="new-pack-description"
                data-testid="create-pack-description-input"
                type="text"
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder="A short tagline displayed on this story pack's main title screen."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#120f0c] border border-[#e8ce9e]/18 text-sm text-[#f4ead5] placeholder:text-[#70624f] focus:outline-none focus:border-[#dfb563]"
              />
            </div>

            {createError && (
              <p role="alert" className="text-xs text-[#e07a73]">
                {createError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setDrawer('none')}
                className="min-h-[38px] px-4 py-2 rounded-xl bg-[#241d17] hover:bg-[#2d251d] border border-[#e8ce9e]/14 text-xs font-medium text-[#ddd0b8] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                data-testid="create-pack-submit-btn"
                disabled={isCreating}
                className="min-h-[38px] px-4 py-2 rounded-xl bg-[#dfb563] hover:bg-[#ecc981] text-[#120f0c] text-xs font-semibold flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {isCreating ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                <span>Create Story Pack</span>
              </button>
            </div>
          </form>
        )}

        {/* Import Story Pack Drawer */}
        {drawer === 'import' && (
          <div
            data-testid="library-import-panel"
            className="mb-6 bg-[#1b1612] border border-[#dfb563]/35 rounded-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#e8ce9e]/12">
              <div>
                <h2 className="text-base font-serif font-semibold text-[#f4ead5]">
                  Import Story Pack into Library
                </h2>
                <p className="text-xs text-[#9d8e77] mt-0.5">
                  Upload a .dungeonstory.zip bundle or .dungeonstory.json file, or paste exported JSON. Existing packs and saves stay untouched.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close import panel"
                onClick={() => setDrawer('none')}
                className="p-1.5 rounded-lg text-[#9d8e77] hover:text-[#f4ead5] hover:bg-[#241d17] cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <input
                ref={importFileInputRef}
                type="file"
                accept=".zip,.json,.dungeonstory.json,.dungeonstory.zip,application/zip,application/json"
                onChange={handleImportFileChange}
                className="hidden"
              />
              <button
                type="button"
                data-testid="library-import-file-btn"
                onClick={() => importFileInputRef.current?.click()}
                disabled={isReadingImport}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#241d17] hover:bg-[#2d251d] border border-[#e8ce9e]/18 text-xs font-semibold text-[#f4ead5] flex items-center gap-2 cursor-pointer"
              >
                {isReadingImport ? (
                  <Loader2 size={14} className="animate-spin text-[#dfb563]" />
                ) : (
                  <Upload size={14} className="text-[#dfb563]" />
                )}
                <span>Choose .zip or .json File</span>
              </button>
              {importFilename && (
                <span className="text-xs text-[#b6a68d] truncate">{importFilename}</span>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="library-import-json"
                className="block text-xs font-medium text-[#ddd0b8]"
              >
                Or paste Story Pack JSON
              </label>
              <textarea
                id="library-import-json"
                data-testid="library-import-json-input"
                rows={4}
                value={rawImportJson}
                onChange={(e) => handleRawJsonChange(e.target.value)}
                placeholder='{"format":"dungeon-agent-story-pack","schemaVersion":3,...}'
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#120f0c] border border-[#e8ce9e]/18 text-xs font-mono text-[#f4ead5] placeholder:text-[#70624f] focus:outline-none focus:border-[#dfb563]"
              />
            </div>

            {importPreview && (
              <div
                data-testid="library-import-preview"
                className={`p-4 rounded-xl border text-xs space-y-2 ${
                  importPreview.ok
                    ? 'bg-[#151c16] border-[#59a976]/35 text-[#d7eadc]'
                    : 'bg-[#261615] border-[#cf564e]/40 text-[#f4c6c3]'
                }`}
              >
                {importPreview.ok && importPreview.manifest ? (
                  <>
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="text-sm font-serif font-semibold text-[#f4ead5]">
                        {importPreview.manifest.name}
                      </span>
                      <span className="font-mono text-[11px] text-[#9d8e77] tabular-nums">
                        by {importPreview.manifest.author} · v{importPreview.manifest.version}
                      </span>
                    </div>
                    {importPreview.manifest.description && (
                      <p className="text-[#b6a68d]">{importPreview.manifest.description}</p>
                    )}
                    {importPreview.counts && (
                      <div className="font-mono text-[11px] text-[#b6a68d] tabular-nums">
                        {importPreview.counts.locations} locations · {importPreview.counts.quests} quests ·{' '}
                        {importPreview.counts.agents} NPCs · {importPreview.counts.narratives} scenes
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-2 pt-2">
                      <button
                        type="button"
                        data-testid="library-confirm-import-add-btn"
                        disabled={isImporting}
                        onClick={() => void handleConfirmImport(false)}
                        className="min-h-[38px] px-4 py-2 rounded-xl bg-[#241d17] hover:bg-[#2d251d] border border-[#e8ce9e]/18 text-xs font-semibold text-[#f4ead5] cursor-pointer"
                      >
                        Add to Library
                      </button>
                      <button
                        type="button"
                        data-testid="library-confirm-import-open-btn"
                        disabled={isImporting}
                        onClick={() => void handleConfirmImport(true)}
                        className="min-h-[38px] px-4 py-2 rounded-xl bg-[#dfb563] hover:bg-[#ecc981] text-[#120f0c] text-xs font-semibold cursor-pointer"
                      >
                        Import &amp; Open
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="flex items-center gap-2">
                    <AlertCircle size={14} className="shrink-0" />
                    <span>{importPreview.error || 'Could not parse story pack.'}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Story Packs Grid */}
        <main className="flex-1 pb-8">
          <div className="flex items-baseline justify-between gap-2 mb-3.5">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-[#9d8e77]">
              Installed Story Packs
            </h2>
            <span className="text-xs font-mono text-[#9d8e77] tabular-nums">
              {packs.length} {packs.length === 1 ? 'pack' : 'packs'}
            </span>
          </div>

          <div
            data-testid="story-packs-grid"
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
          >
            {packs.map((pack) => {
              const isActive = pack.id === activePackId;
              const saveSummary = packSaveSummaries[pack.id] || {
                count: 0,
                line: 'No saves yet · 3 empty slots',
              };
              const isEditing = editingMetaId === pack.id;
              const isConfirming = confirmAction?.packId === pack.id ? confirmAction.type : null;
              const isBusy = busyPackId === pack.id;

              const packCoverUrl = assetService.getWorldMapUrlForPack(pack.manifest);

              return (
                <article
                  key={pack.id}
                  data-testid={`story-pack-card-${pack.id}`}
                  className={`bg-[#1b1612]/96 rounded-2xl overflow-hidden flex flex-col justify-between border transition-colors ${
                    isActive
                      ? 'border-[#dfb563]/60'
                      : 'border-[#e8ce9e]/14 hover:border-[#dfb563]/40'
                  }`}
                >
                  {/* Pack-Scoped World Vista Banner */}
                  <div className="relative h-28 w-full bg-[#120f0c] overflow-hidden shrink-0 border-b border-[#e8ce9e]/10">
                    <img
                      data-testid={`story-pack-cover-${pack.id}`}
                      src={packCoverUrl}
                      alt={`${pack.manifest.name} world art`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-center"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#1b1612] via-[#1b1612]/25 to-transparent pointer-events-none" />
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  {isEditing ? (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#dfb563]">
                          Edit Pack Details
                        </span>
                        <button
                          type="button"
                          aria-label="Cancel editing pack details"
                          onClick={() => setEditingMetaId(null)}
                          className="text-[#9d8e77] hover:text-[#f4ead5] cursor-pointer"
                        >
                          <X size={14} />
                        </button>
                      </div>
                      <div className="space-y-2">
                        <input
                          type="text"
                          aria-label="Pack name"
                          value={editName}
                          onChange={(e) => {
                            setEditName(e.target.value);
                            if (editError) setEditError(null);
                          }}
                          className="w-full px-3 py-2 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/18 text-sm text-[#f4ead5] focus:outline-none focus:border-[#dfb563]"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            aria-label="Pack author"
                            value={editAuthor}
                            onChange={(e) => setEditAuthor(e.target.value)}
                            placeholder="Author"
                            className="w-full px-3 py-1.5 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/18 text-xs text-[#f4ead5] focus:outline-none focus:border-[#dfb563]"
                          />
                          <input
                            type="text"
                            aria-label="Pack version"
                            value={editVersion}
                            onChange={(e) => setEditVersion(e.target.value)}
                            placeholder="1.0.0"
                            className="w-full px-3 py-1.5 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/18 text-xs font-mono text-[#f4ead5] focus:outline-none focus:border-[#dfb563]"
                          />
                        </div>
                        <textarea
                          rows={2}
                          aria-label="Pack synopsis"
                          value={editDescription}
                          onChange={(e) => setEditDescription(e.target.value)}
                          placeholder="Synopsis"
                          className="w-full px-3 py-1.5 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/18 text-xs text-[#f4ead5] focus:outline-none focus:border-[#dfb563]"
                        />
                      </div>
                      {editError && <p className="text-[11px] text-[#e07a73]">{editError}</p>}
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingMetaId(null)}
                          className="px-3 py-1.5 rounded-lg bg-[#241d17] text-xs text-[#b6a68d] hover:text-[#f4ead5] cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleSaveMeta(pack.id)}
                          className="px-3 py-1.5 rounded-lg bg-[#dfb563] hover:bg-[#ecc981] text-[#120f0c] text-xs font-semibold cursor-pointer"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {/* Header & Unboxed Metadata */}
                      <div className="space-y-1.5">
                        <h3 className="text-sm sm:text-base font-serif font-bold text-[#f4ead5] leading-snug break-words">
                          {pack.manifest.name}
                        </h3>
                        <p className="text-[11px] text-[#9d8e77] font-mono tabular-nums">
                          by {pack.manifest.author} · v{pack.manifest.version} ·{' '}
                          {pack.isBuiltIn ? 'Built-in' : 'Custom'}
                          {isActive && (
                            <>
                              {' · '}
                              <span className="text-[#dfb563]">Last Opened</span>
                            </>
                          )}
                        </p>
                      </div>

                      {/* Synopsis */}
                      <p className="text-xs text-[#b6a68d] leading-relaxed line-clamp-2 min-h-[2.4rem]">
                        {pack.manifest.description ||
                          'A custom Side Story world with its own saves and editable materials.'}
                      </p>

                      {/* Quiet Unboxed Stats + Saves */}
                      <div className="pt-3 border-t border-[#e8ce9e]/10 space-y-1.5">
                        <div className="text-[11px] font-mono text-[#9d8e77] tabular-nums">
                          {pack.counts.locations} {pack.counts.locations === 1 ? 'location' : 'locations'} ·{' '}
                          {pack.counts.quests} {pack.counts.quests === 1 ? 'quest' : 'quests'} ·{' '}
                          {pack.counts.agents} {pack.counts.agents === 1 ? 'NPC' : 'NPCs'} ·{' '}
                          {pack.counts.narratives} {pack.counts.narratives === 1 ? 'scene' : 'scenes'}
                        </div>
                        <div
                          data-testid={`story-pack-saves-${pack.id}`}
                          className={`text-xs truncate ${
                            saveSummary.count > 0 ? 'text-[#ddd0b8] font-medium' : 'text-[#8d7e69]'
                          }`}
                        >
                          {saveSummary.line}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Actions */}
                  {!isEditing && (
                    <div className="space-y-2.5 pt-1">
                      {isConfirming ? (
                        <div className="p-3 rounded-xl bg-[#120f0c] border border-[#cf564e]/35 space-y-2">
                          <p className="text-[11px] text-[#f4c6c3]">
                            {isConfirming === 'delete'
                              ? `Delete "${pack.manifest.name}" and its isolated saves?`
                              : `Reset "${pack.manifest.name}" back to built-in realm materials?`}
                          </p>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              data-testid={`confirm-${isConfirming}-pack-${pack.id}`}
                              onClick={() => void handleConfirmDeleteOrReset(pack, isConfirming)}
                              className="flex-1 min-h-[34px] px-3 py-1.5 rounded-lg bg-[#a13c35] hover:bg-[#b7463e] text-[#f4ead5] text-xs font-semibold cursor-pointer"
                            >
                              {isConfirming === 'delete' ? 'Delete Pack' : 'Reset Defaults'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmAction(null)}
                              className="px-3 min-h-[34px] py-1.5 rounded-lg bg-[#241d17] text-xs text-[#b6a68d] hover:text-[#f4ead5] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              data-testid={`open-pack-btn-${pack.id}`}
                              aria-label={`Open ${pack.manifest.name}`}
                              disabled={Boolean(busyPackId)}
                              onClick={() => void handleOpenPack(pack.id)}
                              className={`flex-1 min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60 ${
                                isActive
                                  ? 'bg-[#dfb563] hover:bg-[#ecc981] text-[#120f0c]'
                                  : 'bg-[#261e17] hover:bg-[#dfb563] text-[#f4ead5] hover:text-[#120f0c]'
                              }`}
                            >
                              {isBusy ? (
                                <Loader2 size={14} className="animate-spin" />
                              ) : (
                                <Play size={13} />
                              )}
                              <span>Open</span>
                            </button>

                            <button
                              type="button"
                              data-testid={`edit-pack-btn-${pack.id}`}
                              aria-label={`Edit ${pack.manifest.name} in Studio`}
                              disabled={Boolean(busyPackId)}
                              onClick={() => void handleEditPack(pack.id)}
                              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#261e17] hover:bg-[#33291f] text-[#ddd0b8] hover:text-[#f4ead5] text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <Wrench size={13} className="text-[#dfb563]" />
                              <span>Edit</span>
                            </button>
                          </div>

                          {/* Secondary Utility Strip */}
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-[11px] text-[#9d8e77]">
                            <div className="flex items-center gap-3">
                              <button
                                type="button"
                                data-testid={`export-zip-pack-${pack.id}`}
                                aria-label={`Export ${pack.manifest.name} as ZIP`}
                                disabled={Boolean(exportingPackId)}
                                onClick={() => void handleExportPack(pack, 'zip')}
                                className="inline-flex items-center gap-1 hover:text-[#f4ead5] transition-colors cursor-pointer disabled:opacity-50"
                              >
                                {exportingPackId === `${pack.id}:zip` ? (
                                  <Loader2 size={12} className="animate-spin text-[#dfb563]" />
                                ) : (
                                  <FileArchive size={12} className="text-[#dfb563]/85" />
                                )}
                                <span>ZIP</span>
                              </button>
                              <button
                                type="button"
                                data-testid={`export-json-pack-${pack.id}`}
                                aria-label={`Export ${pack.manifest.name} as JSON`}
                                disabled={Boolean(exportingPackId)}
                                onClick={() => void handleExportPack(pack, 'json')}
                                className="inline-flex items-center gap-1 hover:text-[#f4ead5] transition-colors cursor-pointer disabled:opacity-50"
                              >
                                {exportingPackId === `${pack.id}:json` ? (
                                  <Loader2 size={12} className="animate-spin text-[#dfb563]" />
                                ) : (
                                  <FileJson size={12} className="text-[#dfb563]/85" />
                                )}
                                <span>JSON</span>
                              </button>
                            </div>

                            <div className="flex items-center gap-2.5">
                              <button
                                type="button"
                                aria-label={`Edit details for ${pack.manifest.name}`}
                                onClick={() => beginEditMeta(pack)}
                                title="Edit Name & Details"
                                className="p-1 hover:text-[#f4ead5] transition-colors cursor-pointer"
                              >
                                <Pencil size={12} />
                              </button>
                              <button
                                type="button"
                                aria-label={`Duplicate ${pack.manifest.name}`}
                                onClick={() => void handleDuplicate(pack)}
                                title="Duplicate Story Pack"
                                className="p-1 hover:text-[#f4ead5] transition-colors cursor-pointer"
                              >
                                <Copy size={12} />
                              </button>
                              {pack.isBuiltIn ? (
                                <button
                                  type="button"
                                  aria-label={`Reset ${pack.manifest.name} to defaults`}
                                  onClick={() =>
                                    setConfirmAction({ packId: pack.id, type: 'reset' })
                                  }
                                  title="Reset Built-in Materials"
                                  className="p-1 hover:text-[#dfb563] transition-colors cursor-pointer"
                                >
                                  <RotateCcw size={12} />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  data-testid={`delete-pack-btn-${pack.id}`}
                                  aria-label={`Delete ${pack.manifest.name}`}
                                  onClick={() =>
                                    setConfirmAction({ packId: pack.id, type: 'delete' })
                                  }
                                  title="Delete Story Pack"
                                  className="p-1 hover:text-[#e07a73] transition-colors cursor-pointer"
                                >
                                  <Trash2 size={12} />
                                </button>
                              )}
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                  </div>
                </article>
              );
            })}
          </div>
        </main>

        {/* Quiet Engine Footer */}
        <footer className="pt-4 pb-2 border-t border-[#e8ce9e]/10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#8d7e69]">
          <span className="inline-flex items-center gap-1.5">
            <Download size={12} className="text-[#dfb563]/70" />
            <span>Each story pack stores isolated saves and full Side Story Studio materials.</span>
          </span>
          <span className="font-mono">Side Story · Your RPG Making Framework</span>
        </footer>
      </div>
    </div>
  );
};
