import React, { useEffect, useMemo, useState } from 'react';
import {
  NarrativeBeat,
  NarrativeKind,
  NarrativeScene,
  NarrativeTriggerType,
} from '../../types';
import { modService } from '../../services/modService';
import { useGame } from '../../context/GameContext';
import { NarrativeModal } from '../NarrativeModal';
import { DirectorSequenceEditor } from './DirectorSequenceEditor';
import { MediaAttachmentPicker } from './MediaAttachmentPicker';
import { DIRECTOR_RECIPES } from '../../services/directorService';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Clapperboard,
  Film,
  Image as ImageIcon,
  Play,
  Plus,
  Save,
  SunMoon,
  Trash2,
  Vibrate,
  Video,
} from 'lucide-react';

interface NarrativeEditorProps {
  initialSelectedId?: string | null;
  onBack: () => void;
}

const TRIGGER_OPTIONS: Array<{ value: NarrativeTriggerType; label: string }> = [
  { value: 'MANUAL', label: 'Manual (Available in Journal)' },
  { value: 'ON_NEW_GAME', label: 'On New Game Start' },
  { value: 'ON_LOCATION_ENTER', label: 'On Entering Location' },
  { value: 'ON_QUEST_ACCEPT', label: 'On Accepting Quest' },
  { value: 'ON_QUEST_COMPLETE', label: 'On Completing Quest' },
  { value: 'ON_STORY_NODE_COMPLETE', label: 'On Story Focus Completed' },
];

const BACKDROP_PRESETS = [
  { value: 'bg_forest.jpg', label: 'Forest' },
  { value: 'bg_town.jpg', label: 'Town / Homestead' },
  { value: 'bg_city.jpg', label: 'City / Citadel' },
  { value: 'bg_dungeon.jpg', label: 'Dungeon / Cavern' },
  { value: 'bg_swamp.jpg', label: 'Swamp / Mire' },
  { value: 'bg_mountain.jpg', label: 'Mountain Pass' },
  { value: 'bg_desert.jpg', label: 'Desert / Oasis' },
];

const createBlankNarrative = (kind: NarrativeKind, defaultSceneId?: string): NarrativeScene => {
  const id = `nar_${kind.toLowerCase()}_${Date.now().toString(36)}`;
  if (kind === 'DIRECTOR') {
    return {
      id,
      title: 'New Director Sequence',
      subtitle: 'Automatic Storytelling Sequence',
      kind: 'DIRECTOR',
      author: 'Realm Director',
      eraLabel: 'Current Era',
      backgroundImage: 'bg_forest.jpg',
      summary: 'An automatic storyboard chaining narrative segments with fades, delays, and camera shakes.',
      trigger: {
        type: 'MANUAL',
        once: true,
      },
      autoPlay: true,
      beats: [
        {
          id: `${id}_beat_1`,
          heading: 'Director Sequence',
          body: 'Automatic storytelling sequence.',
        },
      ],
      directorSteps: DIRECTOR_RECIPES[0].buildSteps(defaultSceneId),
    };
  }
  return {
    id,
    title: kind === 'CINEMATIC' ? 'New Cinematic Vignette' : 'New Parchment Writing',
    subtitle: kind === 'CINEMATIC' ? 'Short Sequence' : 'Archival Manuscript',
    kind,
    author: 'Chronicler',
    eraLabel: 'Current Era',
    backgroundImage: 'bg_forest.jpg',
    summary:
      kind === 'CINEMATIC'
        ? 'A short atmospheric sequence woven into your story.'
        : 'A readable letter, codex page, or chronicle discovered in the realm.',
    trigger: {
      type: 'MANUAL',
      once: true,
    },
    beats: [
      {
        id: `${id}_beat_1`,
        heading: kind === 'CINEMATIC' ? 'Opening Frame' : 'I. First Entry',
        backgroundImage: 'bg_forest.jpg',
        body:
          kind === 'CINEMATIC'
            ? 'Lantern light trembles across the cobblestones as distant bells toll.'
            : 'Inscribe your lore, epistle, or chronicle passage here.',
        caption: kind === 'CINEMATIC' ? 'The Crossroads' : 'Sealed in wax',
      },
    ],
  };
};

export const NarrativeEditor: React.FC<NarrativeEditorProps> = ({
  initialSelectedId,
  onBack,
}) => {
  const { actions } = useGame();
  const [scenes, setScenes] = useState<NarrativeScene[]>(() => modService.getMergedNarratives());
  const [selectedId, setSelectedId] = useState<string | null>(
    () => initialSelectedId || modService.getMergedNarratives()[0]?.id || null
  );
  const [draft, setDraft] = useState<NarrativeScene | null>(() => {
    const initial = modService.getMergedNarratives();
    const match = initialSelectedId
      ? initial.find((n) => n.id === initialSelectedId)
      : initial[0];
    return match ? JSON.parse(JSON.stringify(match)) : null;
  });
  const [previewScene, setPreviewScene] = useState<NarrativeScene | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const worldNodes = useMemo(() => Object.values(modService.getMergedWorldNodes()), []);
  const quests = useMemo(() => modService.getMergedQuests(), []);
  const storyNodes = useMemo(() => modService.getMergedStoryNodes(), []);

  useEffect(() => {
    if (!selectedId) {
      setDraft(null);
      return;
    }
    const found = scenes.find((s) => s.id === selectedId);
    if (found) {
      setDraft(JSON.parse(JSON.stringify(found)));
    }
  }, [selectedId, scenes]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 3000);
  };

  const handleCreate = (kind: NarrativeKind) => {
    const firstNonDirector = scenes.find((s) => s.kind !== 'DIRECTOR')?.id;
    const next = createBlankNarrative(kind, firstNonDirector);
    modService.upsertNarrative(next);
    actions.reloadMods();
    const updated = modService.getMergedNarratives();
    setScenes(updated);
    setSelectedId(next.id);
    setDraft(JSON.parse(JSON.stringify(next)));
    showToast(`Created "${next.title}".`);
  };

  const handleSave = () => {
    if (!draft) return;
    modService.upsertNarrative(draft);
    actions.reloadMods();
    const updated = modService.getMergedNarratives();
    setScenes(updated);
    showToast(`Saved "${draft.title}".`);
  };

  const handleDelete = (id: string) => {
    modService.deleteNarrative(id);
    actions.reloadMods();
    const updated = modService.getMergedNarratives();
    setScenes(updated);
    setSelectedId(updated[0]?.id || null);
    showToast('Removed narrative entry.');
  };

  const updateBeat = (idx: number, patch: Partial<NarrativeBeat>) => {
    if (!draft) return;
    const nextBeats = [...draft.beats];
    nextBeats[idx] = { ...nextBeats[idx], ...patch };
    setDraft({ ...draft, beats: nextBeats });
  };

  const addBeat = () => {
    if (!draft) return;
    const nextIdx = draft.beats.length + 1;
    setDraft({
      ...draft,
      beats: [
        ...draft.beats,
        {
          id: `${draft.id}_beat_${Date.now().toString(36)}`,
          heading: draft.kind === 'CINEMATIC' ? `Frame ${nextIdx}` : `Section ${nextIdx}`,
          backgroundImage: draft.backgroundImage || 'bg_forest.jpg',
          body: '',
        },
      ],
    });
  };

  const removeBeat = (idx: number) => {
    if (!draft || draft.beats.length <= 1) return;
    setDraft({
      ...draft,
      beats: draft.beats.filter((_, i) => i !== idx),
    });
  };

  const triggerTargetOptions = useMemo(() => {
    if (!draft) return [];
    if (draft.trigger.type === 'ON_LOCATION_ENTER') {
      return worldNodes.map((n) => ({ id: n.id, label: n.name }));
    }
    if (
      draft.trigger.type === 'ON_QUEST_ACCEPT' ||
      draft.trigger.type === 'ON_QUEST_COMPLETE'
    ) {
      return quests.map((q) => ({ id: q.id, label: q.title }));
    }
    if (draft.trigger.type === 'ON_STORY_NODE_COMPLETE') {
      return storyNodes.map((s) => ({ id: s.id, label: s.title }));
    }
    return [];
  }, [draft, worldNodes, quests, storyNodes]);

  return (
    <div
      data-testid="narrative-editor"
      className="h-full bg-[#120f0c] text-[#f4ead5] flex flex-col overflow-hidden"
    >
      {/* Top Bar */}
      <div className="px-4 sm:px-6 py-3.5 border-b border-[#e8ce9e]/14 bg-[#1b1612] flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="p-2 rounded-xl bg-[#241d17] hover:bg-[#2d241c] border border-[#e8ce9e]/16 text-[#cbbca3] hover:text-[#f4ead5] cursor-pointer transition-colors"
            aria-label="Back to Studio"
          >
            <ArrowLeft size={16} />
          </button>
          <div className="min-w-0">
            <h1 className="font-serif font-semibold text-base sm:text-lg text-[#f4ead5] truncate">
              Cinematics &amp; Writings Studio
            </h1>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#b6a68d] mt-0.5">
              <span className="inline-flex items-center gap-1" title="Chained Director sequences">
                <Clapperboard size={11} className="text-[#dfb563]" />
                <span>Director</span>
              </span>
              <span className="inline-flex items-center gap-1" title="Screen fades & transitions">
                <SunMoon size={11} className="text-[#dfb563]" />
                <span>Fades</span>
              </span>
              <span className="inline-flex items-center gap-1" title="Camera shake effects">
                <Vibrate size={11} className="text-[#dfb563]" />
                <span>Shakes</span>
              </span>
              <span className="inline-flex items-center gap-1" title="Cinematic photo attachments">
                <ImageIcon size={11} className="text-[#dfb563]" />
                <span>Photos</span>
              </span>
              <span className="inline-flex items-center gap-1" title="Cinematic video clips">
                <Video size={11} className="text-[#dfb563]" />
                <span>Clips</span>
              </span>
              <span className="inline-flex items-center gap-1" title="Parchment lore manuscripts">
                <BookOpen size={11} className="text-[#dfb563]" />
                <span>Writings</span>
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {toast && (
            <span className="inline-flex items-center gap-1.5 text-xs text-[#89c99f] px-3 py-1.5 rounded-lg bg-[#18261d] border border-[#59a976]/35">
              <CheckCircle2 size={13} />
              <span>{toast}</span>
            </span>
          )}
          <button
            type="button"
            data-testid="narrative-new-director-btn"
            onClick={() => handleCreate('DIRECTOR')}
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#261d12] hover:bg-[#312516] border border-[#dfb563]/45 text-xs font-medium text-[#f4ead5] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Clapperboard size={13} className="text-[#dfb563]" />
            <span>New Director</span>
          </button>
          <button
            type="button"
            data-testid="narrative-new-cinematic-btn"
            onClick={() => handleCreate('CINEMATIC')}
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#241d17] hover:bg-[#2d241c] border border-[#e8ce9e]/16 text-xs font-medium text-[#f4ead5] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Film size={13} className="text-[#dfb563]" />
            <span>New Cinematic</span>
          </button>
          <button
            type="button"
            data-testid="narrative-new-writing-btn"
            onClick={() => handleCreate('WRITING')}
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#241d17] hover:bg-[#2d241c] border border-[#e8ce9e]/16 text-xs font-medium text-[#f4ead5] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <BookOpen size={13} className="text-[#dfb563]" />
            <span>New Writing</span>
          </button>
        </div>
      </div>

      {/* Split Workspace */}
      <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
        {/* Sidebar List */}
        <aside className="w-full md:w-72 shrink-0 border-b md:border-b-0 md:border-r border-[#e8ce9e]/14 bg-[#16120e] overflow-y-auto p-3 space-y-1.5 max-h-48 md:max-h-none">
          {scenes.map((scene) => {
            const active = scene.id === selectedId;
            const isDirector = scene.kind === 'DIRECTOR';
            const stepOrBeatCount = isDirector
              ? scene.directorSteps?.length || 0
              : scene.beats.length;
            const unitLabel = isDirector
              ? stepOrBeatCount === 1
                ? 'step'
                : 'steps'
              : scene.kind === 'CINEMATIC'
                ? 'beats'
                : 'pages';
            return (
              <button
                key={scene.id}
                type="button"
                data-testid={`narrative-list-item-${scene.id}`}
                onClick={() => setSelectedId(scene.id)}
                className={`w-full text-left px-3 py-2.5 rounded-xl border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#261d12] border-[#dfb563]/65 text-[#f4ead5]'
                    : 'bg-[#1b1612] border-[#e8ce9e]/10 text-[#cbbca3] hover:border-[#e8ce9e]/26'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                  <span className="inline-flex items-center gap-1 text-[#dfb563]">
                    {isDirector ? (
                      <Clapperboard size={11} />
                    ) : scene.kind === 'CINEMATIC' ? (
                      <Film size={11} />
                    ) : (
                      <BookOpen size={11} />
                    )}
                    <span>
                      {isDirector
                        ? 'Director'
                        : scene.kind === 'CINEMATIC'
                          ? 'Cinematic'
                          : 'Writing'}
                    </span>
                  </span>
                  <span className="text-[#9d8e77] tabular-nums">
                    {stepOrBeatCount} {unitLabel}
                  </span>
                </div>
                <div className="font-serif font-semibold text-sm text-[#f4ead5] truncate mt-0.5">
                  {scene.title}
                </div>
                <div className="text-[11px] text-[#9d8e77] truncate mt-0.5">
                  {scene.trigger.type.replace(/_/g, ' ').toLowerCase()}
                </div>
              </button>
            );
          })}
        </aside>

        {/* Main Editor Form */}
        {draft ? (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#e8ce9e]/12">
              <div className="font-mono text-xs text-[#9d8e77]">ID: {draft.id}</div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-testid="narrative-preview-btn"
                  onClick={() => setPreviewScene(draft)}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#241d17] hover:bg-[#2d241c] border border-[#dfb563]/45 text-xs font-medium text-[#dfb563] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Play size={13} />
                  <span>Preview Live</span>
                </button>
                <button
                  type="button"
                  data-testid="narrative-save-btn"
                  onClick={handleSave}
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#dfb563] hover:bg-[#ecc981] text-[#120f0c] font-semibold text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Save size={13} />
                  <span>Save</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(draft.id)}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#2a1715] hover:bg-[#3a1f1c] border border-[#cf564e]/45 text-xs text-[#f2a6a0] flex items-center gap-1 cursor-pointer"
                  aria-label="Delete narrative"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>

            {/* Metadata Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              <label className="space-y-1">
                <span className="text-[11px] text-[#cbbca3]">Title</span>
                <input
                  type="text"
                  value={draft.title}
                  onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#1b1612] border border-[#e8ce9e]/16 focus:border-[#dfb563] text-sm text-[#f4ead5] outline-none"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-[#cbbca3]">Subtitle</span>
                <input
                  type="text"
                  value={draft.subtitle || ''}
                  onChange={(e) => setDraft({ ...draft, subtitle: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#1b1612] border border-[#e8ce9e]/16 focus:border-[#dfb563] text-sm text-[#f4ead5] outline-none"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-[#cbbca3]">Format</span>
                <select
                  value={draft.kind}
                  onChange={(e) => {
                    const nextKind = e.target.value as NarrativeKind;
                    setDraft({
                      ...draft,
                      kind: nextKind,
                      ...(nextKind === 'DIRECTOR' && !draft.directorSteps?.length
                        ? {
                            directorSteps: DIRECTOR_RECIPES[0].buildSteps(
                              scenes.find((s) => s.id !== draft.id && s.kind !== 'DIRECTOR')?.id
                            ),
                            autoPlay: true,
                          }
                        : {}),
                    });
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-[#1b1612] border border-[#e8ce9e]/16 focus:border-[#dfb563] text-sm text-[#f4ead5] outline-none"
                >
                  <option value="CINEMATIC">Tiny Cinematic (Letterboxed Beats)</option>
                  <option value="WRITING">Parchment Writing (Manuscript Folio)</option>
                  <option value="DIRECTOR">Director Sequence (Auto Chained Storyboard)</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[11px] text-[#cbbca3]">Author / Attribution</span>
                <input
                  type="text"
                  value={draft.author || ''}
                  onChange={(e) => setDraft({ ...draft, author: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#1b1612] border border-[#e8ce9e]/16 focus:border-[#dfb563] text-sm text-[#f4ead5] outline-none"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-[#cbbca3]">Era / Date Label</span>
                <input
                  type="text"
                  value={draft.eraLabel || ''}
                  onChange={(e) => setDraft({ ...draft, eraLabel: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#1b1612] border border-[#e8ce9e]/16 focus:border-[#dfb563] text-sm text-[#f4ead5] outline-none"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-[#cbbca3]">Default Backdrop</span>
                <select
                  value={draft.backgroundImage || 'bg_forest.jpg'}
                  onChange={(e) =>
                    setDraft({ ...draft, backgroundImage: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-[#1b1612] border border-[#e8ce9e]/16 focus:border-[#dfb563] text-sm text-[#f4ead5] outline-none"
                >
                  {BACKDROP_PRESETS.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* Trigger Configuration */}
            <div className="p-4 rounded-xl bg-[#1b1612] border border-[#e8ce9e]/14 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <label className="space-y-1">
                <span className="text-[11px] text-[#cbbca3]">When to Trigger</span>
                <select
                  value={draft.trigger.type}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      trigger: {
                        ...draft.trigger,
                        type: e.target.value as NarrativeTriggerType,
                        targetId: undefined,
                      },
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-[#120f0c] border border-[#e8ce9e]/16 text-xs text-[#f4ead5] outline-none"
                >
                  {TRIGGER_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              {triggerTargetOptions.length > 0 && (
                <label className="space-y-1">
                  <span className="text-[11px] text-[#cbbca3]">Target Entity</span>
                  <select
                    value={draft.trigger.targetId || ''}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        trigger: {
                          ...draft.trigger,
                          targetId: e.target.value || undefined,
                        },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#120f0c] border border-[#e8ce9e]/16 text-xs text-[#f4ead5] outline-none"
                  >
                    <option value="">Any Matching Target</option>
                    {triggerTargetOptions.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label className="flex items-center gap-2 pt-5 cursor-pointer text-xs text-[#cbbca3]">
                <input
                  type="checkbox"
                  checked={draft.trigger.once !== false}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      trigger: { ...draft.trigger, once: e.target.checked },
                    })
                  }
                  className="accent-[#dfb563]"
                />
                <span>Auto-trigger once per playthrough</span>
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-[11px] text-[#cbbca3]">Journal Summary</span>
              <textarea
                rows={2}
                value={draft.summary}
                onChange={(e) => setDraft({ ...draft, summary: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-[#1b1612] border border-[#e8ce9e]/16 focus:border-[#dfb563] text-xs text-[#f4ead5] outline-none resize-none"
              />
            </label>

            {/* Beats / Pages OR Director Storyboard Sub-Module */}
            {draft.kind === 'DIRECTOR' ? (
              <DirectorSequenceEditor
                draft={draft}
                allScenes={scenes}
                backdropPresets={BACKDROP_PRESETS}
                onChange={setDraft}
              />
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-semibold text-[#dfb563]">
                    {draft.kind === 'CINEMATIC' ? 'Cinematic Beats' : 'Manuscript Pages'} ({draft.beats.length})
                  </h2>
                  <button
                    type="button"
                    onClick={addBeat}
                    className="min-h-[34px] px-3 py-1 rounded-lg bg-[#241d17] hover:bg-[#2d241c] border border-[#e8ce9e]/16 text-xs text-[#f4ead5] flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus size={13} className="text-[#dfb563]" />
                    <span>Add {draft.kind === 'CINEMATIC' ? 'Beat' : 'Page'}</span>
                  </button>
                </div>

                {draft.beats.map((beat, idx) => (
                  <div
                    key={beat.id}
                    className="p-4 rounded-xl bg-[#1b1612] border border-[#e8ce9e]/14 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono text-[#dfb563]">
                        {draft.kind === 'CINEMATIC' ? `Beat ${idx + 1}` : `Page ${idx + 1}`}
                      </span>
                      {draft.beats.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeBeat(idx)}
                          className="text-xs text-[#cf564e] hover:text-[#f2a6a0] cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input
                        type="text"
                        value={beat.heading || ''}
                        onChange={(e) => updateBeat(idx, { heading: e.target.value })}
                        placeholder="Heading"
                        className="px-3 py-1.5 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/14 text-xs text-[#f4ead5] outline-none"
                      />
                      <input
                        type="text"
                        value={beat.speaker || ''}
                        onChange={(e) => updateBeat(idx, { speaker: e.target.value || undefined })}
                        placeholder="Speaker (optional)"
                        className="px-3 py-1.5 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/14 text-xs text-[#f4ead5] outline-none"
                      />
                      <input
                        type="text"
                        value={beat.caption || ''}
                        onChange={(e) => updateBeat(idx, { caption: e.target.value || undefined })}
                        placeholder="Caption / Marginal Note"
                        className="px-3 py-1.5 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/14 text-xs text-[#f4ead5] outline-none"
                      />
                    </div>

                    <textarea
                      rows={3}
                      value={beat.body}
                      onChange={(e) => updateBeat(idx, { body: e.target.value })}
                      placeholder="Write your narrative prose or spoken dialogue..."
                      className="w-full px-3 py-2 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/14 text-xs sm:text-sm text-[#f4ead5] outline-none resize-y"
                    />

                    <MediaAttachmentPicker
                      media={beat.media}
                      onChange={(media) => updateBeat(idx, { media })}
                      testIdPrefix={`beat-${idx}-media`}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="flex-1 flex items-center justify-center p-8 text-sm text-[#b6a68d]">
            Select a cinematic, writing, or director sequence on the left, or create a new one above.
          </div>
        )}
      </div>

      {/* Live Preview Modal */}
      <NarrativeModal
        scene={previewScene}
        allNarratives={scenes}
        onClose={() => setPreviewScene(null)}
      />
    </div>
  );
};
