import React, { useMemo } from 'react';
import {
  DirectorFadeStyle,
  DirectorShakeIntensity,
  DirectorStepType,
  NarrativeDirectorStep,
  NarrativeScene,
} from '../../types';
import {
  DIRECTOR_RECIPES,
  createDirectorStep,
  describeDirectorStep,
  estimateDirectorDurationSec,
} from '../../services/directorService';
import { MediaAttachmentPicker } from './MediaAttachmentPicker';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Clapperboard,
  Clock,
  Copy,
  Film,
  Sparkles,
  SunMoon,
  Trash2,
  Vibrate,
} from 'lucide-react';

interface DirectorSequenceEditorProps {
  draft: NarrativeScene;
  allScenes: NarrativeScene[];
  backdropPresets: Array<{ value: string; label: string }>;
  onChange: (next: NarrativeScene) => void;
}

const FADE_STYLE_OPTIONS: Array<{ value: DirectorFadeStyle; label: string }> = [
  { value: 'FROM_BLACK', label: 'Fade from Black' },
  { value: 'TO_BLACK', label: 'Fade to Black' },
  { value: 'TO_AMBER', label: 'Amber Glow' },
  { value: 'FLASH', label: 'Quick Flash' },
];

const SHAKE_OPTIONS: Array<{ value: DirectorShakeIntensity; label: string }> = [
  { value: 'SUBTLE', label: 'Subtle Tremor' },
  { value: 'HEAVY', label: 'Heavy Impact' },
  { value: 'QUAKE', label: 'Earthquake' },
];

const SEGMENT_PACE_OPTIONS = [
  { value: 0, label: 'Manual' },
  { value: 3, label: '3s' },
  { value: 5, label: '5s' },
  { value: 7, label: '7s' },
];

const DELAY_OPTIONS = [0.5, 1, 1.5, 2.5, 4];
const FADE_SPEED_OPTIONS = [
  { value: 0.4, label: 'Fast (0.4s)' },
  { value: 0.8, label: 'Smooth (0.8s)' },
  { value: 1.5, label: 'Slow (1.5s)' },
];
const SHAKE_DURATIONS = [0.4, 0.7, 1.2];

export const DirectorSequenceEditor: React.FC<DirectorSequenceEditorProps> = ({
  draft,
  allScenes,
  backdropPresets,
  onChange,
}) => {
  const steps = draft.directorSteps || [];

  const linkableScenes = useMemo(
    () => allScenes.filter((s) => s.id !== draft.id && s.kind !== 'DIRECTOR'),
    [allScenes, draft.id]
  );

  const summary = useMemo(
    () => estimateDirectorDurationSec(draft, allScenes),
    [draft, allScenes]
  );

  const setSteps = (nextSteps: NarrativeDirectorStep[]) => {
    onChange({ ...draft, directorSteps: nextSteps });
  };

  const addStep = (type: DirectorStepType) => {
    const nextStep = createDirectorStep(type, {
      backgroundImage: draft.backgroundImage || 'bg_forest.jpg',
    });
    setSteps([...steps, nextStep]);
  };

  const updateStep = (idx: number, patch: Partial<NarrativeDirectorStep>) => {
    const next = [...steps];
    next[idx] = { ...next[idx], ...patch };
    setSteps(next);
  };

  const moveStep = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= steps.length) return;
    const next = [...steps];
    const [item] = next.splice(idx, 1);
    next.splice(target, 0, item);
    setSteps(next);
  };

  const duplicateStep = (idx: number) => {
    const source = steps[idx];
    if (!source) return;
    const clone: NarrativeDirectorStep = {
      ...JSON.parse(JSON.stringify(source)),
      id: `${source.type.toLowerCase()}_${Date.now().toString(36)}_${idx}`,
    };
    const next = [...steps];
    next.splice(idx + 1, 0, clone);
    setSteps(next);
  };

  const removeStep = (idx: number) => {
    setSteps(steps.filter((_, i) => i !== idx));
  };

  const applyRecipe = (recipeId: string) => {
    const recipe = DIRECTOR_RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return;
    setSteps(recipe.buildSteps(linkableScenes[0]?.id));
  };

  const renderStepIcon = (type: DirectorStepType) => {
    if (type === 'DELAY') return <Clock size={14} className="text-[#dfb563]" />;
    if (type === 'FADE') return <SunMoon size={14} className="text-[#dfb563]" />;
    if (type === 'SHAKE') return <Vibrate size={14} className="text-[#dfb563]" />;
    return <Film size={14} className="text-[#dfb563]" />;
  };

  const stepTypeTitle = (type: DirectorStepType) => {
    if (type === 'DELAY') return 'Timed Delay';
    if (type === 'FADE') return 'Screen Fade';
    if (type === 'SHAKE') return 'Camera Shake';
    return 'Narrative Segment';
  };

  return (
    <div data-testid="director-sequence-editor" className="space-y-5">
      {/* Header & Quick-Start Recipes */}
      <div className="p-4 rounded-xl bg-[#1b1612] border border-[#e8ce9e]/14 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-serif font-semibold text-[#f4ead5] flex items-center gap-2">
              <Clapperboard size={15} className="text-[#dfb563] shrink-0" />
              <span>Director Storyboard</span>
            </h2>
            <p className="text-xs text-[#b6a68d] mt-0.5 font-mono tabular-nums">
              {steps.length} {steps.length === 1 ? 'step' : 'steps'} · {summary.cueCount}{' '}
              {summary.cueCount === 1 ? 'playable cue' : 'playable cues'} ·{' '}
              {summary.totalSec > 0 ? `~${summary.totalSec}s` : 'Manual pacing'}
              {summary.hasManualPause ? ' (+ manual hold)' : ' (fully automatic)'}
            </p>
          </div>

          <label className="flex items-center gap-2 text-xs text-[#cbbca3] cursor-pointer">
            <input
              type="checkbox"
              checked={draft.autoPlay !== false}
              onChange={(e) => onChange({ ...draft, autoPlay: e.target.checked })}
              className="accent-[#dfb563]"
            />
            <span>Auto-play on start</span>
          </label>
        </div>

        {/* 1-Click Starter Recipes */}
        <div className="pt-3 border-t border-[#e8ce9e]/10 flex flex-wrap items-center gap-2">
          <span className="text-[11px] text-[#9d8e77] flex items-center gap-1 mr-1">
            <Sparkles size={12} className="text-[#dfb563]" />
            <span>Quick Recipes:</span>
          </span>
          {DIRECTOR_RECIPES.map((recipe) => {
            const previewSteps = recipe.buildSteps(linkableScenes[0]?.id).slice(0, 5);
            return (
              <button
                key={recipe.id}
                type="button"
                data-testid={`director-recipe-${recipe.id}`}
                onClick={() => applyRecipe(recipe.id)}
                title={recipe.description}
                className="min-h-[34px] px-3 py-1 rounded-lg bg-[#120f0c] hover:bg-[#241d17] border border-[#e8ce9e]/16 hover:border-[#dfb563]/45 text-xs text-[#e6dac3] transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-2"
              >
                <span>{recipe.name}</span>
                <span className="inline-flex items-center gap-0.5 text-[#dfb563]/80" aria-hidden="true">
                  {previewSteps.map((s, idx) => (
                    <React.Fragment key={`${recipe.id}_${idx}`}>
                      {idx > 0 && <ArrowRight size={9} className="text-[#70624f]" />}
                      {s.type === 'DELAY' ? (
                        <Clock size={11} />
                      ) : s.type === 'FADE' ? (
                        <SunMoon size={11} />
                      ) : s.type === 'SHAKE' ? (
                        <Vibrate size={11} />
                      ) : (
                        <Film size={11} />
                      )}
                    </React.Fragment>
                  ))}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Vertical Sequence Steps */}
      <div className="space-y-3">
        {steps.length === 0 ? (
          <div className="p-6 rounded-xl bg-[#1b1612] border border-dashed border-[#e8ce9e]/20 text-center space-y-2.5">
            <p className="text-sm font-serif text-[#f4ead5]">
              Your Director storyboard is empty.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs text-[#b6a68d]">
              <span className="inline-flex items-center gap-1.5">
                <Film size={13} className="text-[#dfb563]" />
                <span>Segment</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock size={13} className="text-[#dfb563]" />
                <span>Delay</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <SunMoon size={13} className="text-[#dfb563]" />
                <span>Fade</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Vibrate size={13} className="text-[#dfb563]" />
                <span>Shake</span>
              </span>
            </div>
          </div>
        ) : (
          steps.map((step, idx) => {
            const isLinkedScene = step.type === 'SEGMENT' && Boolean(step.sceneId);
            return (
              <div
                key={step.id}
                data-testid={`director-step-card-${idx}`}
                className="p-4 rounded-xl bg-[#1b1612] border border-[#e8ce9e]/14 space-y-3.5"
              >
                {/* Step Header Row */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#e8ce9e]/10">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs font-mono text-[#9d8e77] tabular-nums shrink-0">
                      {String(idx + 1).padStart(2, '0')}.
                    </span>
                    {renderStepIcon(step.type)}
                    <span className="text-xs font-semibold text-[#f4ead5] whitespace-nowrap">
                      {stepTypeTitle(step.type)}
                    </span>
                    <span className="text-[#70624f]" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-xs text-[#b6a68d] truncate">
                      {describeDirectorStep(step, allScenes)}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveStep(idx, -1)}
                      aria-label={`Move step ${idx + 1} up`}
                      className="p-1.5 rounded-lg bg-[#120f0c] hover:bg-[#241d17] border border-[#e8ce9e]/14 text-[#cbbca3] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <ArrowUp size={13} />
                    </button>
                    <button
                      type="button"
                      disabled={idx === steps.length - 1}
                      onClick={() => moveStep(idx, 1)}
                      aria-label={`Move step ${idx + 1} down`}
                      className="p-1.5 rounded-lg bg-[#120f0c] hover:bg-[#241d17] border border-[#e8ce9e]/14 text-[#cbbca3] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <ArrowDown size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => duplicateStep(idx)}
                      aria-label={`Duplicate step ${idx + 1}`}
                      className="p-1.5 rounded-lg bg-[#120f0c] hover:bg-[#241d17] border border-[#e8ce9e]/14 text-[#cbbca3] cursor-pointer"
                    >
                      <Copy size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeStep(idx)}
                      aria-label={`Remove step ${idx + 1}`}
                      className="p-1.5 rounded-lg bg-[#2a1715] hover:bg-[#3a1f1c] border border-[#cf564e]/40 text-[#f2a6a0] cursor-pointer"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                {/* Step Controls by Type */}
                {step.type === 'SEGMENT' && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      {/* Source Mode Switch */}
                      <div className="inline-flex items-center rounded-lg bg-[#120f0c] border border-[#e8ce9e]/14 p-0.5 text-xs">
                        <button
                          type="button"
                          onClick={() =>
                            updateStep(idx, {
                              sceneId: linkableScenes[0]?.id || undefined,
                            })
                          }
                          disabled={linkableScenes.length === 0}
                          className={`px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap disabled:opacity-40 ${
                            isLinkedScene
                              ? 'bg-[#dfb563] text-[#120f0c]'
                              : 'text-[#b6a68d] hover:text-[#f4ead5]'
                          }`}
                        >
                          Existing Scene
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateStep(idx, {
                              sceneId: undefined,
                              heading: step.heading || 'Story Moment',
                              body:
                                step.body ||
                                'Write a short narrative moment for this beat.',
                            })
                          }
                          className={`px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
                            !isLinkedScene
                              ? 'bg-[#dfb563] text-[#120f0c]'
                              : 'text-[#b6a68d] hover:text-[#f4ead5]'
                          }`}
                        >
                          Quick Inline Beat
                        </button>
                      </div>

                      {/* Simple Auto-Advance Pacing Selector */}
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="text-[#9d8e77] mr-1">Auto-advance:</span>
                        {SEGMENT_PACE_OPTIONS.map((opt) => (
                          <button
                            key={opt.label}
                            type="button"
                            onClick={() => updateStep(idx, { durationSec: opt.value })}
                            className={`px-2.5 py-1 rounded-lg border font-mono text-[11px] transition-colors cursor-pointer whitespace-nowrap ${
                              step.durationSec === opt.value
                                ? 'bg-[#dfb563] text-[#120f0c] border-[#dfb563] font-semibold'
                                : 'bg-[#120f0c] text-[#cbbca3] border-[#e8ce9e]/14 hover:border-[#e8ce9e]/30'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {isLinkedScene ? (
                      <label className="block space-y-1">
                        <span className="text-[11px] text-[#cbbca3]">
                          Chained Narrative Scene
                        </span>
                        <select
                          value={step.sceneId || ''}
                          onChange={(e) =>
                            updateStep(idx, { sceneId: e.target.value || undefined })
                          }
                          className="w-full px-3 py-2 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/16 focus:border-[#dfb563] text-xs sm:text-sm text-[#f4ead5] outline-none"
                        >
                          {linkableScenes.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.title} ({s.kind === 'WRITING' ? 'Writing' : 'Cinematic'} ·{' '}
                              {s.beats.length} {s.beats.length === 1 ? 'beat' : 'beats'})
                            </option>
                          ))}
                        </select>
                      </label>
                    ) : (
                      <div className="space-y-2.5">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <input
                            type="text"
                            value={step.heading || ''}
                            onChange={(e) => updateStep(idx, { heading: e.target.value })}
                            placeholder="Heading"
                            className="px-3 py-1.5 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/14 text-xs text-[#f4ead5] outline-none focus:border-[#dfb563]"
                          />
                          <input
                            type="text"
                            value={step.speaker || ''}
                            onChange={(e) =>
                              updateStep(idx, { speaker: e.target.value || undefined })
                            }
                            placeholder="Speaker (optional)"
                            className="px-3 py-1.5 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/14 text-xs text-[#f4ead5] outline-none focus:border-[#dfb563]"
                          />
                          <select
                            value={step.backgroundImage || draft.backgroundImage || 'bg_forest.jpg'}
                            onChange={(e) =>
                              updateStep(idx, { backgroundImage: e.target.value })
                            }
                            className="px-3 py-1.5 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/14 text-xs text-[#f4ead5] outline-none focus:border-[#dfb563]"
                          >
                            {backdropPresets.map((p) => (
                              <option key={p.value} value={p.value}>
                                Backdrop: {p.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <textarea
                          rows={2}
                          value={step.body || ''}
                          onChange={(e) => updateStep(idx, { body: e.target.value })}
                          placeholder="Write the story moment or spoken line..."
                          className="w-full px-3 py-2 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/14 text-xs sm:text-sm text-[#f4ead5] outline-none focus:border-[#dfb563] resize-y"
                        />
                        <MediaAttachmentPicker
                          media={step.media}
                          onChange={(media) => updateStep(idx, { media })}
                          testIdPrefix={`director-step-${idx}-media`}
                        />
                      </div>
                    )}
                  </div>
                )}

                {step.type === 'DELAY' && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="text-[#9d8e77] mr-1">Hold Duration:</span>
                      {DELAY_OPTIONS.map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => updateStep(idx, { durationSec: sec })}
                          className={`px-3 py-1.5 rounded-lg border font-mono text-xs transition-colors cursor-pointer tabular-nums ${
                            step.durationSec === sec
                              ? 'bg-[#dfb563] text-[#120f0c] border-[#dfb563] font-semibold'
                              : 'bg-[#120f0c] text-[#cbbca3] border-[#e8ce9e]/14 hover:border-[#e8ce9e]/30'
                          }`}
                        >
                          {sec}s
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      value={step.holdCaption || ''}
                      onChange={(e) =>
                        updateStep(idx, { holdCaption: e.target.value || undefined })
                      }
                      placeholder="Optional quiet caption shown during the pause (leave empty for silent hold)"
                      className="w-full px-3 py-2 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/14 focus:border-[#dfb563] text-xs text-[#f4ead5] outline-none"
                    />
                  </div>
                )}

                {step.type === 'FADE' && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="text-[#9d8e77] mr-1">Fade Effect:</span>
                      {FADE_STYLE_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => updateStep(idx, { fadeStyle: opt.value })}
                          className={`px-3 py-1.5 rounded-lg border text-xs transition-colors cursor-pointer whitespace-nowrap ${
                            (step.fadeStyle || 'TO_BLACK') === opt.value
                              ? 'bg-[#dfb563] text-[#120f0c] border-[#dfb563] font-semibold'
                              : 'bg-[#120f0c] text-[#cbbca3] border-[#e8ce9e]/14 hover:border-[#e8ce9e]/30'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="text-[#9d8e77] mr-1">Speed:</span>
                      {FADE_SPEED_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => updateStep(idx, { durationSec: opt.value })}
                          className={`px-2.5 py-1 rounded-lg border font-mono text-[11px] transition-colors cursor-pointer whitespace-nowrap ${
                            step.durationSec === opt.value
                              ? 'bg-[#dfb563] text-[#120f0c] border-[#dfb563] font-semibold'
                              : 'bg-[#120f0c] text-[#cbbca3] border-[#e8ce9e]/14 hover:border-[#e8ce9e]/30'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {step.type === 'SHAKE' && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="text-[#9d8e77] mr-1">Intensity:</span>
                      {SHAKE_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => updateStep(idx, { shakeIntensity: opt.value })}
                          className={`px-3 py-1.5 rounded-lg border text-xs transition-colors cursor-pointer whitespace-nowrap ${
                            (step.shakeIntensity || 'HEAVY') === opt.value
                              ? 'bg-[#dfb563] text-[#120f0c] border-[#dfb563] font-semibold'
                              : 'bg-[#120f0c] text-[#cbbca3] border-[#e8ce9e]/14 hover:border-[#e8ce9e]/30'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="text-[#9d8e77] mr-1">Duration:</span>
                      {SHAKE_DURATIONS.map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => updateStep(idx, { durationSec: sec })}
                          className={`px-3 py-1 rounded-lg border font-mono text-xs transition-colors cursor-pointer tabular-nums ${
                            step.durationSec === sec
                              ? 'bg-[#dfb563] text-[#120f0c] border-[#dfb563] font-semibold'
                              : 'bg-[#120f0c] text-[#cbbca3] border-[#e8ce9e]/14 hover:border-[#e8ce9e]/30'
                          }`}
                        >
                          {sec}s
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Bottom 4-Button Add Step Dock */}
      <div className="p-3.5 rounded-xl bg-[#16120e] border border-[#e8ce9e]/14 flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-[#b6a68d] mr-1">Add Step:</span>
        <button
          type="button"
          data-testid="director-add-segment-btn"
          onClick={() => addStep('SEGMENT')}
          className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#241d17] hover:bg-[#2d241c] border border-[#e8ce9e]/18 text-xs font-medium text-[#f4ead5] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Film size={13} className="text-[#dfb563]" />
          <span>Play Segment</span>
        </button>
        <button
          type="button"
          data-testid="director-add-delay-btn"
          onClick={() => addStep('DELAY')}
          className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#241d17] hover:bg-[#2d241c] border border-[#e8ce9e]/18 text-xs font-medium text-[#f4ead5] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Clock size={13} className="text-[#dfb563]" />
          <span>Timed Delay</span>
        </button>
        <button
          type="button"
          data-testid="director-add-fade-btn"
          onClick={() => addStep('FADE')}
          className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#241d17] hover:bg-[#2d241c] border border-[#e8ce9e]/18 text-xs font-medium text-[#f4ead5] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
        >
          <SunMoon size={13} className="text-[#dfb563]" />
          <span>Screen Fade</span>
        </button>
        <button
          type="button"
          data-testid="director-add-shake-btn"
          onClick={() => addStep('SHAKE')}
          className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#241d17] hover:bg-[#2d241c] border border-[#e8ce9e]/18 text-xs font-medium text-[#f4ead5] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Vibrate size={13} className="text-[#dfb563]" />
          <span>Camera Shake</span>
        </button>
      </div>
    </div>
  );
};
