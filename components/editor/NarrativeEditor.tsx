import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CutsceneActor,
  CutsceneActorAnimation,
  CutsceneActorExitAnimation,
  CutsceneActorIdleMotion,
  CutsceneBackgroundTransition,
  CutsceneOverlayTint,
  CutsceneScreenShake,
  CutsceneTextAnimation,
  CutsceneTextPosition,
  NarrativeBeat,
  NarrativeScene,
  NarrativeTriggerType,
} from '../../types';
import { modService } from '../../services/modService';
import { assetService } from '../../services/assetService';
import { useGame } from '../../context/GameContext';
import { NarrativeModal } from '../NarrativeModal';
import { CutsceneStage } from '../CutsceneStage';
import { MediaAttachmentPicker } from './MediaAttachmentPicker';
import {
  ACTOR_ENTER_ANIMATIONS,
  ACTOR_EXIT_ANIMATIONS,
  ACTOR_IDLE_MOTIONS,
  BACKGROUND_TRANSITIONS,
  OVERLAY_TINT_OPTIONS,
  SCREEN_SHAKE_OPTIONS,
  TEXT_ANIMATIONS,
  TEXT_POSITIONS,
  computeBeatTimelineSpanSec,
  createBlankCutscene,
  createDefaultCutsceneActor,
  normalizeCutsceneBeatFields,
  resolveBeatActors,
} from '../../services/cutsceneService';
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  Film,
  FlipHorizontal,
  Image as ImageIcon,
  Layers,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Type,
  Upload,
  Users,
} from 'lucide-react';

interface NarrativeEditorProps {
  initialSelectedId?: string | null;
  onBack: () => void;
}

const TRIGGER_OPTIONS: Array<{ value: NarrativeTriggerType; label: string }> = [
  { value: 'MANUAL', label: 'Card Action / Journal (Manual)' },
  { value: 'ON_NEW_GAME', label: 'On New Game Start' },
  { value: 'ON_LOCATION_ENTER', label: 'On Entering Location' },
  { value: 'ON_QUEST_ACCEPT', label: 'On Accepting Quest' },
  { value: 'ON_QUEST_COMPLETE', label: 'On Completing Quest' },
  { value: 'ON_STORY_NODE_COMPLETE', label: 'On Story Focus Completed' },
];

type InspectorTab = 'ACTORS' | 'STAGE' | 'TEXT';

export const NarrativeEditor: React.FC<NarrativeEditorProps> = ({
  initialSelectedId,
  onBack,
}) => {
  const { actions } = useGame();
  const [scenes, setScenes] = useState<NarrativeScene[]>(() => modService.getMergedNarratives());
  const [selectedId, setSelectedId] = useState<string | null>(
    () => initialSelectedId || modService.getMergedNarratives()[0]?.id || null
  );
  const [selectedBeatIdx, setSelectedBeatIdx] = useState(0);
  const [selectedActorId, setSelectedActorId] = useState<string | null>(null);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('ACTORS');
  const [previewScene, setPreviewScene] = useState<NarrativeScene | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Live beat timeline preview clock inside Studio
  const [elapsedSec, setElapsedSec] = useState(2.2);
  const [isPlaying, setIsPlaying] = useState(false);
  const pngUploadInputRef = useRef<HTMLInputElement | null>(null);

  const locations = useMemo(() => Object.values(modService.getMergedWorldNodes()), []);
  const quests = useMemo(() => modService.getMergedQuests(), []);
  const storyNodes = useMemo(() => modService.getMergedStoryNodes(), []);
  const presetPortraits = useMemo(() => assetService.getPresetPortraits(), []);
  const backgroundPresets = useMemo(() => assetService.getBackgroundTemplates(), []);

  useEffect(() => {
    if (initialSelectedId && scenes.some((s) => s.id === initialSelectedId)) {
      setSelectedId(initialSelectedId);
      setSelectedBeatIdx(0);
    }
  }, [initialSelectedId, scenes]);

  const selectedScene = useMemo(
    () => scenes.find((s) => s.id === selectedId) || null,
    [scenes, selectedId]
  );

  const safeBeatIdx = selectedScene
    ? Math.min(selectedBeatIdx, Math.max(0, selectedScene.beats.length - 1))
    : 0;
  const activeBeat: NarrativeBeat | null = selectedScene?.beats[safeBeatIdx] || null;
  const beatActors = useMemo(
    () => (activeBeat ? resolveBeatActors(activeBeat) : []),
    [activeBeat]
  );

  const timelineSpanSec = useMemo(
    () => (activeBeat ? computeBeatTimelineSpanSec(activeBeat) : 4),
    [activeBeat]
  );

  useEffect(() => {
    if (!beatActors.length) {
      setSelectedActorId(null);
    } else if (!selectedActorId || !beatActors.some((a) => a.id === selectedActorId)) {
      setSelectedActorId(beatActors[0].id);
    }
  }, [beatActors, selectedActorId]);

  // Live studio playback loop
  useEffect(() => {
    if (!isPlaying || !activeBeat) return;
    let rafId = 0;
    let lastTs = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;
      setElapsedSec((prev) => {
        const next = prev + dt;
        if (next >= timelineSpanSec) {
          setIsPlaying(false);
          return timelineSpanSec;
        }
        return next;
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, activeBeat, timelineSpanSec]);

  const selectedActor = useMemo(
    () => beatActors.find((a) => a.id === selectedActorId) || null,
    [beatActors, selectedActorId]
  );

  const flashStatus = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 2600);
  };

  const updateSelectedScene = (updater: (scene: NarrativeScene) => NarrativeScene) => {
    if (!selectedId) return;
    setScenes((prev) => prev.map((s) => (s.id === selectedId ? updater(s) : s)));
  };

  const updateActiveBeat = (patch: Partial<NarrativeBeat>) => {
    updateSelectedScene((scene) => {
      const nextBeats = scene.beats.map((b, idx) =>
        idx === safeBeatIdx ? { ...b, ...patch } : b
      );
      return { ...scene, beats: nextBeats };
    });
  };

  const updateBeatActors = (updater: (actors: CutsceneActor[]) => CutsceneActor[]) => {
    if (!activeBeat) return;
    const current = resolveBeatActors(activeBeat);
    const next = updater(current);
    updateActiveBeat({ actors: next, portrait: undefined });
  };

  const handleCreateCutscene = () => {
    const fresh = createBlankCutscene(scenes.length + 1);
    setScenes((prev) => [...prev, fresh]);
    setSelectedId(fresh.id);
    setSelectedBeatIdx(0);
    setSelectedActorId(fresh.beats[0]?.actors?.[0]?.id || null);
    setElapsedSec(1.8);
    setIsPlaying(false);
    flashStatus('Created new cutscene');
  };

  const handleDeleteCutscene = (id: string) => {
    modService.deleteNarrative(id);
    const nextList = scenes.filter((s) => s.id !== id);
    setScenes(nextList);
    if (selectedId === id) {
      setSelectedId(nextList[0]?.id || null);
      setSelectedBeatIdx(0);
    }
    actions.reloadMods();
    flashStatus('Deleted cutscene');
  };

  const handleSaveAll = () => {
    modService.saveAllNarratives(scenes);
    actions.reloadMods();
    flashStatus('All cutscenes saved');
  };

  const handleAddBeat = () => {
    if (!selectedScene) return;
    const nextIdx = selectedScene.beats.length;
    const newBeat: NarrativeBeat = {
      id: `${selectedScene.id}_beat_${Date.now()}`,
      heading: `Shot ${nextIdx + 1}`,
      speaker: activeBeat?.speaker || 'Narrator',
      backgroundImage: activeBeat?.backgroundImage || selectedScene.backgroundImage || 'forest.jpg',
      ...normalizeCutsceneBeatFields({
        backgroundTransition: 'FADE',
        textPosition: 'BOTTOM',
        textAnimation: 'FADE_UP',
        textDelaySec: 0.3,
        textDurationSec: 0.55,
      }),
      actors: beatActors.map((a, idx) => ({
        ...a,
        id: `actor_${Date.now()}_${idx + 1}`,
      })),
      body: 'Continue the scene with new actor staging or dialogue.',
      caption: `Shot ${nextIdx + 1}`,
    };
    updateSelectedScene((s) => ({ ...s, beats: [...s.beats, newBeat] }));
    setSelectedBeatIdx(nextIdx);
    setElapsedSec(0);
    setIsPlaying(true);
  };

  const handleDuplicateBeat = () => {
    if (!selectedScene || !activeBeat) return;
    const copy: NarrativeBeat = {
      ...JSON.parse(JSON.stringify(activeBeat)),
      id: `${selectedScene.id}_beat_${Date.now()}`,
      heading: `${activeBeat.heading || 'Shot'} (Copy)`,
      actors: resolveBeatActors(activeBeat).map((a, idx) => ({
        ...a,
        id: `actor_${Date.now()}_${idx + 1}`,
      })),
    };
    const nextBeats = [...selectedScene.beats];
    nextBeats.splice(safeBeatIdx + 1, 0, copy);
    updateSelectedScene((s) => ({ ...s, beats: nextBeats }));
    setSelectedBeatIdx(safeBeatIdx + 1);
  };

  const handleRemoveBeat = (idx: number) => {
    if (!selectedScene || selectedScene.beats.length <= 1) return;
    updateSelectedScene((s) => ({
      ...s,
      beats: s.beats.filter((_, i) => i !== idx),
    }));
    setSelectedBeatIdx(Math.max(0, idx - 1));
  };

  const handleAddActor = (imageUrl?: string, label?: string) => {
    if (!activeBeat) return;
    const existing = resolveBeatActors(activeBeat);
    const defaultPortrait = presetPortraits[existing.length % Math.max(1, presetPortraits.length)];
    const actor = createDefaultCutsceneActor(existing.length, {
      imageUrl: imageUrl || defaultPortrait?.value || 'valerius.png',
      label: label || defaultPortrait?.label || `Actor ${existing.length + 1}`,
    });
    updateBeatActors((curr) => [...curr, actor]);
    setSelectedActorId(actor.id);
    setInspectorTab('ACTORS');
    setElapsedSec(Math.max(elapsedSec, actor.enterDelaySec + actor.enterDurationSec + 0.2));
  };

  const handleUploadActorPng = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      const cleanLabel = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'PNG Actor';
      handleAddActor(dataUrl, cleanLabel);
      flashStatus(`Added "${cleanLabel}" PNG to stage`);
    };
    reader.readAsDataURL(file);
  };

  const handleUpdateActor = (actorId: string, patch: Partial<CutsceneActor>) => {
    updateBeatActors((curr) =>
      curr.map((a) => (a.id === actorId ? { ...a, ...patch } : a))
    );
  };

  const handleRemoveActor = (actorId: string) => {
    updateBeatActors((curr) => curr.filter((a) => a.id !== actorId));
  };

  const handleReplayBeat = () => {
    setElapsedSec(0);
    setIsPlaying(true);
  };

  return (
    <div className="flex flex-col h-full bg-[#0e0e13] text-stone-100 overflow-hidden">
      {/* Studio Top Bar */}
      <div className="px-4 py-3 bg-[#15151d] shadow-[0_8px_24px_rgba(0,0,0,0.45)] flex flex-wrap justify-between items-center gap-3 z-10 shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 text-stone-300 hover:text-white bg-white/[0.06] hover:bg-white/[0.11] px-3 py-1.5 rounded-lg text-xs font-bold uppercase transition-colors cursor-pointer"
          >
            <ArrowLeft size={15} /> Back
          </button>
          <div>
            <h2 className="text-base md:text-lg font-serif font-bold text-amber-300 tracking-wider uppercase flex items-center gap-2">
              <Film size={18} /> Cutscene Studio
            </h2>
            <p className="text-[11px] text-stone-400">
              Design multi-actor PNG staging, backdrops, and timed transition animations
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {statusMsg && (
            <div className="flex items-center gap-1.5 bg-emerald-950/90 text-emerald-300 px-3 py-1.5 rounded-lg text-xs font-medium">
              <CheckCircle2 size={14} /> {statusMsg}
            </div>
          )}

          <button
            type="button"
            data-testid="new-cutscene-btn"
            onClick={handleCreateCutscene}
            className="bg-amber-500/18 hover:bg-amber-500/28 text-amber-200 px-3 py-1.5 rounded-lg flex items-center gap-1.5 font-bold text-xs uppercase tracking-wider cursor-pointer transition-colors"
          >
            <Plus size={14} /> New Cutscene
          </button>

          {selectedScene && (
            <button
              type="button"
              data-testid="preview-cutscene-btn"
              onClick={() => setPreviewScene(selectedScene)}
              className="bg-purple-500/20 hover:bg-purple-500/32 text-purple-200 px-3 py-1.5 rounded-lg flex items-center gap-1.5 font-bold text-xs uppercase tracking-wider cursor-pointer transition-colors"
            >
              <Play size={14} /> Preview Full
            </button>
          )}

          <button
            type="button"
            data-testid="save-cutscenes-btn"
            onClick={handleSaveAll}
            className="bg-amber-600 hover:bg-amber-500 text-stone-950 px-4 py-1.5 rounded-lg flex items-center gap-1.5 font-bold text-xs uppercase tracking-wider cursor-pointer transition-colors shadow-lg"
          >
            <Save size={14} /> Save All
          </button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left Sidebar — Unified Cutscenes Library */}
        <div className="w-60 md:w-72 bg-[#121219] flex flex-col shrink-0 overflow-hidden shadow-[inset_-1px_0_0_rgba(255,255,255,0.04)]">
          <div className="px-3.5 py-2.5 text-[10px] font-bold uppercase tracking-[0.16em] text-stone-400 flex items-center justify-between">
            <span>All Cutscenes ({scenes.length})</span>
            <span className="text-amber-400/80">Unified</span>
          </div>

          <div className="flex-1 overflow-y-auto px-2 pb-4 space-y-1">
            {scenes.map((scene) => {
              const active = scene.id === selectedId;
              const actorCount = scene.beats.reduce(
                (acc, b) => acc + resolveBeatActors(b).length,
                0
              );
              return (
                <button
                  key={scene.id}
                  type="button"
                  data-testid={`cutscene-list-item-${scene.id}`}
                  onClick={() => {
                    setSelectedId(scene.id);
                    setSelectedBeatIdx(0);
                    setElapsedSec(1.8);
                    setIsPlaying(false);
                  }}
                  className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors cursor-pointer ${
                    active
                      ? 'bg-amber-500/16 text-amber-100 shadow-[inset_2px_0_0_#f59e0b]'
                      : 'text-stone-300 hover:bg-white/[0.04]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold truncate">{scene.title}</span>
                    <span className="text-[10px] text-stone-400 shrink-0">
                      {scene.beats.length}b
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-1 text-[10px] text-stone-500">
                    <span className="truncate">{scene.subtitle || scene.id}</span>
                    <span className="shrink-0">
                      {actorCount} {actorCount === 1 ? 'actor' : 'actors'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Canvas & Inspector */}
        {selectedScene && activeBeat ? (
          <div className="flex-1 overflow-y-auto px-4 md:px-6 py-4 space-y-4">
            {/* Cutscene Metadata Row */}
            <div className="bg-[#161620] rounded-xl p-3.5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div className="md:col-span-4">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1">
                  Cutscene Title
                </label>
                <input
                  value={selectedScene.title}
                  onChange={(e) =>
                    updateSelectedScene((s) => ({ ...s, title: e.target.value }))
                  }
                  className="w-full bg-[#0d0d13] text-sm font-serif font-bold text-amber-100 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-amber-400/60"
                />
              </div>

              <div className="md:col-span-3">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1">
                  Subtitle / Chapter
                </label>
                <input
                  value={selectedScene.subtitle || ''}
                  onChange={(e) =>
                    updateSelectedScene((s) => ({ ...s, subtitle: e.target.value }))
                  }
                  placeholder="Act I · Crossroads"
                  className="w-full bg-[#0d0d13] text-xs text-stone-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-amber-400/60"
                />
              </div>

              <div className="md:col-span-4">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1">
                  Auto Trigger (Also Triggerable from Any Card Option)
                </label>
                <div className="flex gap-2">
                  <select
                    value={selectedScene.trigger.type}
                    onChange={(e) =>
                      updateSelectedScene((s) => ({
                        ...s,
                        trigger: {
                          ...s.trigger,
                          type: e.target.value as NarrativeTriggerType,
                          targetId: undefined,
                        },
                      }))
                    }
                    className="flex-1 bg-[#0d0d13] text-xs text-stone-200 rounded-lg px-2.5 py-1.5"
                  >
                    {TRIGGER_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>

                  {selectedScene.trigger.type === 'ON_LOCATION_ENTER' && (
                    <select
                      value={selectedScene.trigger.targetId || ''}
                      onChange={(e) =>
                        updateSelectedScene((s) => ({
                          ...s,
                          trigger: { ...s.trigger, targetId: e.target.value || undefined },
                        }))
                      }
                      className="w-36 bg-[#0d0d13] text-xs text-amber-200 rounded-lg px-2 py-1.5"
                    >
                      <option value="">Any Location</option>
                      {locations.map((loc) => (
                        <option key={loc.id} value={loc.id}>
                          {loc.name}
                        </option>
                      ))}
                    </select>
                  )}

                  {(selectedScene.trigger.type === 'ON_QUEST_ACCEPT' ||
                    selectedScene.trigger.type === 'ON_QUEST_COMPLETE') && (
                    <select
                      value={selectedScene.trigger.targetId || ''}
                      onChange={(e) =>
                        updateSelectedScene((s) => ({
                          ...s,
                          trigger: { ...s.trigger, targetId: e.target.value || undefined },
                        }))
                      }
                      className="w-36 bg-[#0d0d13] text-xs text-amber-200 rounded-lg px-2 py-1.5"
                    >
                      <option value="">Any Quest</option>
                      {quests.map((q) => (
                        <option key={q.id} value={q.id}>
                          {q.title}
                        </option>
                      ))}
                    </select>
                  )}

                  {selectedScene.trigger.type === 'ON_STORY_NODE_COMPLETE' && (
                    <select
                      value={selectedScene.trigger.targetId || ''}
                      onChange={(e) =>
                        updateSelectedScene((s) => ({
                          ...s,
                          trigger: { ...s.trigger, targetId: e.target.value || undefined },
                        }))
                      }
                      className="w-36 bg-[#0d0d13] text-xs text-amber-200 rounded-lg px-2 py-1.5"
                    >
                      <option value="">Any Focus</option>
                      {storyNodes.map((n) => (
                        <option key={n.id} value={n.id}>
                          {n.title}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              <div className="md:col-span-1 flex justify-end">
                <button
                  type="button"
                  title="Delete Cutscene"
                  onClick={() => handleDeleteCutscene(selectedScene.id)}
                  className="p-2 rounded-lg bg-rose-950/60 hover:bg-rose-900/70 text-rose-300 cursor-pointer"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>

            {/* Beat Selector Strip */}
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 flex-wrap">
                {selectedScene.beats.map((b, idx) => (
                  <button
                    key={b.id}
                    type="button"
                    data-testid={`studio-beat-tab-${idx}`}
                    onClick={() => {
                      setSelectedBeatIdx(idx);
                      setElapsedSec(1.8);
                      setIsPlaying(false);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      idx === safeBeatIdx
                        ? 'bg-amber-500 text-stone-950 font-bold shadow'
                        : 'bg-[#171722] text-stone-300 hover:bg-white/[0.08]'
                    }`}
                  >
                    {idx + 1}. {b.heading || 'Shot'}
                  </button>
                ))}
                <button
                  type="button"
                  data-testid="add-beat-btn"
                  onClick={handleAddBeat}
                  className="px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-amber-300 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Plus size={13} /> Add Beat
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleDuplicateBeat}
                  className="px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-stone-300 text-xs flex items-center gap-1 cursor-pointer"
                >
                  <Copy size={12} /> Duplicate
                </button>
                {selectedScene.beats.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveBeat(safeBeatIdx)}
                    className="px-2.5 py-1.5 rounded-lg bg-rose-950/50 hover:bg-rose-900/60 text-rose-300 text-xs flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 size={12} /> Remove Beat
                  </button>
                )}
              </div>
            </div>

            {/* Interactive 16:9 Cutscene Stage + Transport & Visual Timing Track */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
              <div className="xl:col-span-7 space-y-3">
                <div className="rpg-card-frame rounded-xl overflow-hidden shadow-[0_18px_45px_rgba(0,0,0,0.65)]">
                  <CutsceneStage
                    scene={selectedScene}
                    beat={activeBeat}
                    elapsedSec={elapsedSec}
                    isPlaying={isPlaying}
                    interactive
                    compact
                    selectedActorId={selectedActorId}
                    onSelectActor={(id) => {
                      setSelectedActorId(id);
                      setInspectorTab('ACTORS');
                    }}
                    onMoveActor={(id, x, y) => handleUpdateActor(id, { x, y })}
                  />
                </div>

                {/* Stage Playback Transport & Scrubber */}
                <div className="bg-[#161620] rounded-xl px-3.5 py-2.5 flex items-center gap-3">
                  <button
                    type="button"
                    data-testid="studio-replay-btn"
                    onClick={handleReplayBeat}
                    className="bg-amber-500/20 hover:bg-amber-500/32 text-amber-200 px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <RotateCcw size={13} /> Replay Beat
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsPlaying((p) => !p)}
                    className="bg-white/[0.07] hover:bg-white/[0.12] text-stone-100 p-1.5 rounded-lg cursor-pointer shrink-0"
                    title={isPlaying ? 'Pause' : 'Play'}
                  >
                    {isPlaying ? <Pause size={14} /> : <Play size={14} />}
                  </button>

                  <input
                    type="range"
                    aria-label="Beat timeline scrubber"
                    min={0}
                    max={timelineSpanSec}
                    step={0.05}
                    value={Math.min(elapsedSec, timelineSpanSec)}
                    onChange={(e) => {
                      setIsPlaying(false);
                      setElapsedSec(parseFloat(e.target.value));
                    }}
                    className="flex-1 accent-amber-400 cursor-pointer"
                  />

                  <span className="text-[11px] font-mono text-stone-300 tabular-nums shrink-0 w-20 text-right">
                    {elapsedSec.toFixed(1)}s / {timelineSpanSec.toFixed(1)}s
                  </span>
                </div>

                {/* Visual Timing Track */}
                <div
                  data-testid="cutscene-timeline-tracks"
                  className="bg-[#14141d] rounded-xl p-3 space-y-2"
                >
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-stone-400">
                    <span>Appearance &amp; Transition Timeline (Drag actors directly on stage)</span>
                    <span className="font-mono text-stone-500">0s — {timelineSpanSec.toFixed(1)}s</span>
                  </div>

                  <div className="relative space-y-1.5">
                    {/* Playhead indicator */}
                    <div
                      className="absolute top-0 bottom-0 w-0.5 bg-amber-400/90 pointer-events-none z-10"
                      style={{
                        left: `calc(7.5rem + (100% - 7.5rem) * ${Math.min(1, elapsedSec / timelineSpanSec)})`,
                      }}
                    />

                    {/* Background Track */}
                    <div className="flex items-center gap-2">
                      <span className="w-28 text-[10px] text-stone-400 truncate shrink-0">
                        Backdrop
                      </span>
                      <div className="flex-1 h-4 bg-[#0c0c12] rounded overflow-hidden relative">
                        <div className="absolute inset-y-0 left-0 right-0 bg-sky-500/25 flex items-center px-1.5 text-[9px] text-sky-200 truncate">
                          {activeBeat.backgroundTransition || 'FADE'}
                          {activeBeat.screenShake && activeBeat.screenShake !== 'NONE'
                            ? ` · ${activeBeat.screenShake}`
                            : ''}
                        </div>
                      </div>
                    </div>

                    {/* Actor Tracks */}
                    {beatActors.map((actor) => {
                      const leftPct = (actor.enterDelaySec / timelineSpanSec) * 100;
                      const enterWidthPct = (actor.enterDurationSec / timelineSpanSec) * 100;
                      const endSec = actor.exitAtSec
                        ? Math.min(timelineSpanSec, actor.exitAtSec + (actor.exitDurationSec ?? 0.45))
                        : timelineSpanSec;
                      const totalWidthPct = Math.max(
                        4,
                        ((endSec - actor.enterDelaySec) / timelineSpanSec) * 100
                      );
                      const isSel = actor.id === selectedActorId;
                      return (
                        <button
                          key={actor.id}
                          type="button"
                          onClick={() => {
                            setSelectedActorId(actor.id);
                            setInspectorTab('ACTORS');
                          }}
                          className={`w-full flex items-center gap-2 text-left rounded py-0.5 cursor-pointer transition-colors ${
                            isSel ? 'bg-amber-500/10' : 'hover:bg-white/[0.03]'
                          }`}
                        >
                          <span
                            className={`w-28 text-[10px] truncate shrink-0 ${
                              isSel ? 'text-amber-300 font-bold' : 'text-stone-300'
                            }`}
                          >
                            {actor.label}
                          </span>
                          <div className="flex-1 h-4 bg-[#0c0c12] rounded overflow-hidden relative">
                            <div
                              className="absolute inset-y-0 bg-amber-500/35 rounded"
                              style={{ left: `${leftPct}%`, width: `${totalWidthPct}%` }}
                            />
                            <div
                              className="absolute inset-y-0 bg-amber-400/80 rounded-l"
                              style={{ left: `${leftPct}%`, width: `${Math.min(enterWidthPct, totalWidthPct)}%` }}
                            />
                            <span
                              className="absolute inset-y-0 flex items-center px-1.5 text-[9px] text-stone-100 font-mono truncate pointer-events-none"
                              style={{ left: `${leftPct}%` }}
                            >
                              {actor.enterDelaySec.toFixed(1)}s · {actor.enterAnimation}
                            </span>
                          </div>
                        </button>
                      );
                    })}

                    {/* Dialogue Text Track */}
                    <div className="flex items-center gap-2">
                      <span className="w-28 text-[10px] text-purple-300 truncate shrink-0">
                        Dialogue Text
                      </span>
                      <div className="flex-1 h-4 bg-[#0c0c12] rounded overflow-hidden relative">
                        <div
                          className="absolute inset-y-0 right-0 bg-purple-500/35 rounded flex items-center px-1.5 text-[9px] text-purple-100 font-mono truncate"
                          style={{
                            left: `${Math.min(92, ((activeBeat.textDelaySec ?? 0.2) / timelineSpanSec) * 100)}%`,
                          }}
                        >
                          {(activeBeat.textDelaySec ?? 0.2).toFixed(1)}s · {activeBeat.textAnimation || 'FADE_UP'}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Inspector Tabs: Actors & Timing | Backdrop & Camera | Text & Dialogue */}
              <div className="xl:col-span-5 bg-[#161620] rounded-xl p-4 space-y-4">
                <div className="grid grid-cols-3 gap-1.5 bg-[#0d0d13] p-1 rounded-lg">
                  <button
                    type="button"
                    data-testid="inspector-tab-actors"
                    onClick={() => setInspectorTab('ACTORS')}
                    className={`py-1.5 rounded-md text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      inspectorTab === 'ACTORS'
                        ? 'bg-amber-500 text-stone-950'
                        : 'text-stone-400 hover:text-white'
                    }`}
                  >
                    <Users size={13} /> Actors ({beatActors.length})
                  </button>
                  <button
                    type="button"
                    data-testid="inspector-tab-stage"
                    onClick={() => setInspectorTab('STAGE')}
                    className={`py-1.5 rounded-md text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      inspectorTab === 'STAGE'
                        ? 'bg-amber-500 text-stone-950'
                        : 'text-stone-400 hover:text-white'
                    }`}
                  >
                    <ImageIcon size={13} /> Backdrop
                  </button>
                  <button
                    type="button"
                    data-testid="inspector-tab-text"
                    onClick={() => setInspectorTab('TEXT')}
                    className={`py-1.5 rounded-md text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      inspectorTab === 'TEXT'
                        ? 'bg-amber-500 text-stone-950'
                        : 'text-stone-400 hover:text-white'
                    }`}
                  >
                    <Type size={13} /> Dialogue
                  </button>
                </div>

                {/* TAB 1: FOREGROUND PNG ACTORS & TIMING */}
                {inspectorTab === 'ACTORS' && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
                        Foreground PNG Actors
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          data-testid="add-actor-btn"
                          onClick={() => handleAddActor()}
                          className="bg-amber-500/20 hover:bg-amber-500/32 text-amber-200 px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Plus size={13} /> Add Actor
                        </button>
                        <button
                          type="button"
                          onClick={() => pngUploadInputRef.current?.click()}
                          className="bg-white/[0.07] hover:bg-white/[0.14] text-stone-200 px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <Upload size={12} /> Upload PNG
                        </button>
                        <input
                          ref={pngUploadInputRef}
                          type="file"
                          accept="image/png,image/webp,image/gif,image/jpeg"
                          className="hidden"
                          onChange={(e) => {
                            handleUploadActorPng(e.target.files?.[0]);
                            e.target.value = '';
                          }}
                        />
                      </div>
                    </div>

                    {/* Actor Selector Strip */}
                    {beatActors.length > 0 ? (
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {beatActors.map((actor) => {
                          const isSel = actor.id === selectedActorId;
                          return (
                            <button
                              key={actor.id}
                              type="button"
                              onClick={() => setSelectedActorId(actor.id)}
                              className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
                                isSel
                                  ? 'bg-amber-500/22 text-amber-100 ring-1 ring-amber-400/70'
                                  : 'bg-[#0e0e15] text-stone-300 hover:bg-white/[0.06]'
                              }`}
                            >
                              <img
                                src={assetService.getAvatarUrl(actor.imageUrl, actor.label)}
                                alt={actor.label}
                                className="w-5 h-5 object-contain rounded"
                              />
                              <span className="font-semibold max-w-[110px] truncate">{actor.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="bg-[#0e0e15] rounded-lg p-4 text-center text-xs text-stone-400">
                        Add one or more PNG actors to stage characters, props, or portraits on this beat.
                      </div>
                    )}

                    {/* Selected Actor Properties */}
                    {selectedActor && (
                      <div className="bg-[#0f0f17] rounded-xl p-3.5 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <input
                            aria-label="Actor label"
                            value={selectedActor.label}
                            onChange={(e) =>
                              handleUpdateActor(selectedActor.id, { label: e.target.value })
                            }
                            className="flex-1 bg-[#181824] text-xs font-bold text-white rounded px-2.5 py-1.5"
                            placeholder="Actor name"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateActor(selectedActor.id, { flipX: !selectedActor.flipX })
                            }
                            className={`px-2 py-1.5 rounded text-xs flex items-center gap-1 cursor-pointer ${
                              selectedActor.flipX
                                ? 'bg-amber-500/25 text-amber-200'
                                : 'bg-[#181824] text-stone-300'
                            }`}
                            title="Flip Horizontal"
                          >
                            <FlipHorizontal size={13} /> Flip
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveActor(selectedActor.id)}
                            className="p-1.5 rounded bg-rose-950/60 hover:bg-rose-900/70 text-rose-300 cursor-pointer"
                            title="Remove Actor"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>

                        {/* Actor Art Picker */}
                        <div>
                          <label className="block text-[10px] font-bold uppercase text-stone-400 mb-1">
                            Foreground PNG / Portrait
                          </label>
                          <div className="flex gap-2">
                            <select
                              aria-label="Actor portrait preset"
                              value={
                                presetPortraits.some((p) => p.value === selectedActor.imageUrl)
                                  ? selectedActor.imageUrl
                                  : ''
                              }
                              onChange={(e) => {
                                if (!e.target.value) return;
                                const match = presetPortraits.find((p) => p.value === e.target.value);
                                handleUpdateActor(selectedActor.id, {
                                  imageUrl: e.target.value,
                                  label: match?.label || selectedActor.label,
                                });
                              }}
                              className="flex-1 bg-[#181824] text-xs text-stone-100 rounded px-2.5 py-1.5"
                            >
                              <option value="">Custom PNG / Data URI</option>
                              {presetPortraits.map((p) => (
                                <option key={p.value} value={p.value}>
                                  {p.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        {/* Placement Sliders */}
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <div className="flex justify-between text-[10px] text-stone-400 mb-0.5">
                              <span>X Position</span>
                              <span className="font-mono">{Math.round(selectedActor.x)}%</span>
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={100}
                              step={1}
                              value={selectedActor.x}
                              onChange={(e) =>
                                handleUpdateActor(selectedActor.id, { x: Number(e.target.value) })
                              }
                              className="w-full accent-amber-400"
                            />
                          </div>
                          <div>
                            <div className="flex justify-between text-[10px] text-stone-400 mb-0.5">
                              <span>Y Position</span>
                              <span className="font-mono">{Math.round(selectedActor.y)}%</span>
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={100}
                              step={1}
                              value={selectedActor.y}
                              onChange={(e) =>
                                handleUpdateActor(selectedActor.id, { y: Number(e.target.value) })
                              }
                              className="w-full accent-amber-400"
                            />
                          </div>
                          <div>
                            <div className="flex justify-between text-[10px] text-stone-400 mb-0.5">
                              <span>Scale</span>
                              <span className="font-mono">{selectedActor.scale.toFixed(2)}x</span>
                            </div>
                            <input
                              type="range"
                              min={0.35}
                              max={2.0}
                              step={0.05}
                              value={selectedActor.scale}
                              onChange={(e) =>
                                handleUpdateActor(selectedActor.id, {
                                  scale: Number(e.target.value),
                                })
                              }
                              className="w-full accent-amber-400"
                            />
                          </div>
                          <div>
                            <div className="flex justify-between text-[10px] text-stone-400 mb-0.5">
                              <span className="flex items-center gap-1">
                                <Layers size={10} /> Layer (Z)
                              </span>
                              <span className="font-mono">{selectedActor.zIndex}</span>
                            </div>
                            <input
                              type="range"
                              min={1}
                              max={15}
                              step={1}
                              value={selectedActor.zIndex}
                              onChange={(e) =>
                                handleUpdateActor(selectedActor.id, {
                                  zIndex: Number(e.target.value),
                                })
                              }
                              className="w-full accent-amber-400"
                            />
                          </div>
                        </div>

                        {/* Entrance & Idle Animation Timing */}
                        <div className="pt-2 border-t border-white/[0.06] space-y-2.5">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300/90 flex items-center gap-1.5">
                            <Sparkles size={11} /> Appearance &amp; Motion Timing
                          </div>

                          <div className="grid grid-cols-2 gap-2.5">
                            <div>
                              <label className="block text-[10px] text-stone-400 mb-1">
                                Entrance Animation
                              </label>
                              <select
                                value={selectedActor.enterAnimation}
                                onChange={(e) =>
                                  handleUpdateActor(selectedActor.id, {
                                    enterAnimation: e.target.value as CutsceneActorAnimation,
                                  })
                                }
                                className="w-full bg-[#181824] text-xs text-stone-100 rounded px-2 py-1.5"
                              >
                                {ACTOR_ENTER_ANIMATIONS.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div>
                              <label className="block text-[10px] text-stone-400 mb-1">
                                Idle Motion
                              </label>
                              <select
                                value={selectedActor.idleMotion || 'NONE'}
                                onChange={(e) =>
                                  handleUpdateActor(selectedActor.id, {
                                    idleMotion: e.target.value as CutsceneActorIdleMotion,
                                  })
                                }
                                className="w-full bg-[#181824] text-xs text-stone-100 rounded px-2 py-1.5"
                              >
                                {ACTOR_IDLE_MOTIONS.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div>
                              <label className="block text-[10px] text-stone-400 mb-1">
                                Appear Delay (sec)
                              </label>
                              <input
                                type="number"
                                min={0}
                                max={20}
                                step={0.1}
                                value={selectedActor.enterDelaySec}
                                onChange={(e) =>
                                  handleUpdateActor(selectedActor.id, {
                                    enterDelaySec: Math.max(0, parseFloat(e.target.value) || 0),
                                  })
                                }
                                className="w-full bg-[#181824] text-xs font-mono text-amber-200 rounded px-2.5 py-1.5"
                              />
                            </div>

                            <div>
                              <label className="block text-[10px] text-stone-400 mb-1">
                                Entrance Duration (sec)
                              </label>
                              <input
                                type="number"
                                min={0.05}
                                max={10}
                                step={0.1}
                                value={selectedActor.enterDurationSec}
                                onChange={(e) =>
                                  handleUpdateActor(selectedActor.id, {
                                    enterDurationSec: Math.max(0.05, parseFloat(e.target.value) || 0.6),
                                  })
                                }
                                className="w-full bg-[#181824] text-xs font-mono text-amber-200 rounded px-2.5 py-1.5"
                              />
                            </div>

                            <div>
                              <label className="block text-[10px] text-stone-400 mb-1">
                                Exit At (0 = Stay)
                              </label>
                              <input
                                type="number"
                                min={0}
                                max={60}
                                step={0.2}
                                value={selectedActor.exitAtSec || 0}
                                onChange={(e) => {
                                  const v = parseFloat(e.target.value) || 0;
                                  handleUpdateActor(selectedActor.id, {
                                    exitAtSec: v > 0 ? v : undefined,
                                  });
                                }}
                                className="w-full bg-[#181824] text-xs font-mono text-stone-200 rounded px-2.5 py-1.5"
                              />
                            </div>

                            <div>
                              <label className="block text-[10px] text-stone-400 mb-1">
                                Exit Animation
                              </label>
                              <select
                                value={selectedActor.exitAnimation || 'FADE_OUT'}
                                onChange={(e) =>
                                  handleUpdateActor(selectedActor.id, {
                                    exitAnimation: e.target.value as CutsceneActorExitAnimation,
                                  })
                                }
                                className="w-full bg-[#181824] text-xs text-stone-100 rounded px-2 py-1.5"
                              >
                                {ACTOR_EXIT_ANIMATIONS.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 2: BACKDROP, CAMERA & TIMING */}
                {inspectorTab === 'STAGE' && (
                  <div className="space-y-3.5">
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-stone-400 mb-1">
                        Stage Backdrop Preset
                      </label>
                      <select
                        value={activeBeat.backgroundImage || selectedScene.backgroundImage || ''}
                        onChange={(e) =>
                          updateActiveBeat({ backgroundImage: e.target.value })
                        }
                        className="w-full bg-[#0e0e15] text-xs text-stone-100 rounded-lg px-3 py-2"
                      >
                        {backgroundPresets.map((bg) => (
                          <option key={bg.id} value={bg.imageUrl}>
                            {bg.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-stone-400 mb-1">
                          Background Transition
                        </label>
                        <select
                          value={activeBeat.backgroundTransition || 'FADE'}
                          onChange={(e) =>
                            updateActiveBeat({
                              backgroundTransition: e.target.value as CutsceneBackgroundTransition,
                            })
                          }
                          className="w-full bg-[#0e0e15] text-xs text-sky-200 rounded-lg px-2.5 py-2"
                        >
                          {BACKGROUND_TRANSITIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold uppercase text-stone-400 mb-1">
                          Camera Shake
                        </label>
                        <select
                          value={activeBeat.screenShake || 'NONE'}
                          onChange={(e) =>
                            updateActiveBeat({
                              screenShake: e.target.value as CutsceneScreenShake,
                            })
                          }
                          className="w-full bg-[#0e0e15] text-xs text-rose-200 rounded-lg px-2.5 py-2"
                        >
                          {SCREEN_SHAKE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold uppercase text-stone-400 mb-1">
                          Color Tint
                        </label>
                        <select
                          value={activeBeat.overlayTint || 'NONE'}
                          onChange={(e) =>
                            updateActiveBeat({
                              overlayTint: e.target.value as CutsceneOverlayTint,
                            })
                          }
                          className="w-full bg-[#0e0e15] text-xs text-stone-200 rounded-lg px-2.5 py-2"
                        >
                          {OVERLAY_TINT_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold uppercase text-stone-400 mb-1">
                          Auto-Advance (sec, 0 = Manual)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={60}
                          step={0.5}
                          value={activeBeat.durationSec || 0}
                          onChange={(e) =>
                            updateActiveBeat({
                              durationSec: Math.max(0, parseFloat(e.target.value) || 0),
                            })
                          }
                          className="w-full bg-[#0e0e15] text-xs font-mono text-amber-200 rounded-lg px-2.5 py-2"
                        />
                      </div>
                    </div>

                    <div className="pt-2 border-t border-white/[0.06]">
                      <MediaAttachmentPicker
                        media={activeBeat.media}
                        onChange={(media) => updateActiveBeat({ media })}
                        label="Custom Backdrop Photo or Video (Optional)"
                      />
                    </div>
                  </div>
                )}

                {/* TAB 3: TEXT & DIALOGUE TIMING */}
                {inspectorTab === 'TEXT' && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-stone-400 mb-1">
                          Speaker Name
                        </label>
                        <input
                          value={activeBeat.speaker || ''}
                          onChange={(e) => updateActiveBeat({ speaker: e.target.value })}
                          placeholder="e.g. King Alaric"
                          className="w-full bg-[#0e0e15] text-xs text-amber-200 rounded-lg px-2.5 py-2"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-stone-400 mb-1">
                          Shot Heading
                        </label>
                        <input
                          value={activeBeat.heading}
                          onChange={(e) => updateActiveBeat({ heading: e.target.value })}
                          placeholder="e.g. The War Horn Sounds"
                          className="w-full bg-[#0e0e15] text-xs text-white rounded-lg px-2.5 py-2"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold uppercase text-stone-400 mb-1">
                        Dialogue / Narration Text
                      </label>
                      <textarea
                        rows={4}
                        value={activeBeat.body}
                        onChange={(e) => updateActiveBeat({ body: e.target.value })}
                        className="w-full bg-[#0e0e15] text-xs font-serif text-stone-100 rounded-lg p-2.5 leading-relaxed"
                        placeholder="Write what is spoken or narrated during this beat..."
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-stone-400 mb-1">
                          Caption / Location Stamp
                        </label>
                        <input
                          value={activeBeat.caption || ''}
                          onChange={(e) => updateActiveBeat({ caption: e.target.value })}
                          placeholder="e.g. Crossroads · Dusk"
                          className="w-full bg-[#0e0e15] text-xs text-stone-200 rounded-lg px-2.5 py-1.5"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold uppercase text-stone-400 mb-1">
                          Text Position
                        </label>
                        <select
                          value={activeBeat.textPosition || 'BOTTOM'}
                          onChange={(e) =>
                            updateActiveBeat({
                              textPosition: e.target.value as CutsceneTextPosition,
                            })
                          }
                          className="w-full bg-[#0e0e15] text-xs text-stone-200 rounded-lg px-2.5 py-1.5"
                        >
                          {TEXT_POSITIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold uppercase text-stone-400 mb-1">
                          Text Animation
                        </label>
                        <select
                          value={activeBeat.textAnimation || 'FADE_UP'}
                          onChange={(e) =>
                            updateActiveBeat({
                              textAnimation: e.target.value as CutsceneTextAnimation,
                            })
                          }
                          className="w-full bg-[#0e0e15] text-xs text-purple-200 rounded-lg px-2.5 py-1.5"
                        >
                          {TEXT_ANIMATIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold uppercase text-stone-400 mb-1">
                          Text Appear Delay (sec)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={20}
                          step={0.1}
                          value={activeBeat.textDelaySec ?? 0.2}
                          onChange={(e) =>
                            updateActiveBeat({
                              textDelaySec: Math.max(0, parseFloat(e.target.value) || 0),
                            })
                          }
                          className="w-full bg-[#0e0e15] text-xs font-mono text-purple-200 rounded-lg px-2.5 py-1.5"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-stone-500 gap-3">
            <Film size={44} className="opacity-30" />
            <p className="text-xs uppercase tracking-widest">Select or create a cutscene</p>
          </div>
        )}
      </div>

      {/* Live Fullscreen Cutscene Preview */}
      {previewScene && (
        <NarrativeModal
          scene={previewScene}
          allNarratives={scenes}
          onClose={() => setPreviewScene(null)}
        />
      )}
    </div>
  );
};
