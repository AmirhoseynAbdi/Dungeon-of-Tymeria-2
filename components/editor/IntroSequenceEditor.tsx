import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Dices,
  Eye,
  Film,
  Flame,
  Layers,
  Package,
  Plus,
  RotateCcw,
  Save,
  Shield,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Attribute, EquipmentSlot, ItemDefinition } from '../../types';
import { modService } from '../../services/modService';
import {
  INTRO_STAGE_ORDER,
  IntroCardChoice,
  IntroGearGrant,
  IntroSequenceConfig,
  IntroSignalReaction,
  IntroStageKey,
  IntroThemeTone,
} from '../../services/introSequenceService';
import { IntroSequenceModal } from '../IntroSequenceModal';

interface IntroSequenceEditorProps {
  onBack: () => void;
  onSaved?: () => void;
}

const ATTRIBUTE_OPTIONS: Attribute[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
const SLOT_OPTIONS: EquipmentSlot[] = ['head', 'amulet', 'body', 'mainHand', 'offHand', 'ring', 'legs'];
const DIRECTION_OPTIONS: Array<IntroCardChoice['direction']> = ['LEFT', 'RIGHT', 'UP', 'DOWN'];
const TONE_OPTIONS: Array<IntroSignalReaction['tone']> = ['ALLY', 'MYSTERY', 'ALERT', 'CHAOS'];

const STAGE_ICONS: Record<IntroStageKey, React.ReactNode> = {
  discoveryCard: <Layers size={15} />,
  skillCheckGear: <Dices size={15} />,
  hudAndGear: <Package size={15} />,
  suitAndCombatDrill: <Shield size={15} />,
  signalClimax: <Flame size={15} />,
  campaignLaunch: <Sparkles size={15} />,
};

export const IntroSequenceEditor: React.FC<IntroSequenceEditorProps> = ({ onBack, onSaved }) => {
  const [draft, setDraft] = useState<IntroSequenceConfig>(() => modService.getIntroSequenceConfig());
  const [selectedStageIndex, setSelectedStageIndex] = useState<number>(0);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [saveBanner, setSaveBanner] = useState<string | null>(null);

  const allItems = useMemo<ItemDefinition[]>(() => {
    const merged = modService.getMergedItems();
    return Object.values(merged).sort((a, b) => a.name.localeCompare(b.name));
  }, []);

  const equippableItems = useMemo(
    () => allItems.filter((item) => Boolean(item.equipSlot)),
    [allItems]
  );

  const consumableItems = useMemo(
    () => allItems.filter((item) => item.type === 'CONSUMABLE' || item.stackable),
    [allItems]
  );

  const activeStageMeta = INTRO_STAGE_ORDER[selectedStageIndex] || INTRO_STAGE_ORDER[0];
  const stageKey = activeStageMeta.key;

  const updateStage = <K extends IntroStageKey>(
    key: K,
    updater: (prev: IntroSequenceConfig['stages'][K]) => IntroSequenceConfig['stages'][K]
  ) => {
    setDraft((prev) => ({
      ...prev,
      stages: {
        ...prev.stages,
        [key]: updater(prev.stages[key]),
      },
    }));
    setSaveBanner(null);
  };

  const handleSave = () => {
    const saved = modService.saveIntroSequenceConfig(draft);
    setDraft(saved);
    onSaved?.();
    setSaveBanner('Intro sequence saved to Story Pack.');
    window.setTimeout(() => setSaveBanner(null), 2600);
  };

  const handleReset = () => {
    const defaults = modService.resetIntroSequenceConfig();
    setDraft(defaults);
    onSaved?.();
    setSaveBanner('Reset to Story Pack default intro.');
    window.setTimeout(() => setSaveBanner(null), 2600);
  };

  const renderGearEditor = (
    gear: IntroGearGrant,
    onChange: (next: IntroGearGrant) => void,
    label: string
  ) => (
    <div className="p-4 rounded-xl bg-[#120f0c] border border-[#e8ce9e]/14 space-y-3">
      <div className="text-[11px] font-mono uppercase tracking-wider text-[#dfb563] font-semibold">
        {label}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="block space-y-1">
          <span className="text-[11px] text-[#b6a68d]">Item From Pack Registry</span>
          <select
            value={gear.itemId}
            onChange={(e) => {
              const chosen = equippableItems.find((i) => i.id === e.target.value);
              onChange({
                ...gear,
                itemId: e.target.value,
                displayName: chosen ? chosen.name : gear.displayName,
                slot: chosen?.equipSlot || gear.slot,
              });
            }}
            className="w-full px-3 py-2 rounded-lg bg-[#1b1612] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
          >
            {!equippableItems.some((i) => i.id === gear.itemId) && (
              <option value={gear.itemId}>{gear.displayName} ({gear.itemId})</option>
            )}
            {equippableItems.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} [{item.equipSlot}]
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1">
          <span className="text-[11px] text-[#b6a68d]">Equip Slot</span>
          <select
            value={gear.slot}
            onChange={(e) => onChange({ ...gear, slot: e.target.value as EquipmentSlot })}
            className="w-full px-3 py-2 rounded-lg bg-[#1b1612] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
          >
            {SLOT_OPTIONS.map((slot) => (
              <option key={slot} value={slot}>
                {slot.toUpperCase()}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1">
          <span className="text-[11px] text-[#b6a68d]">Display Name</span>
          <input
            type="text"
            value={gear.displayName}
            onChange={(e) => onChange({ ...gear, displayName: e.target.value })}
            className="w-full px-3 py-2 rounded-lg bg-[#1b1612] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
          />
        </label>

        <label className="block space-y-1">
          <span className="text-[11px] text-[#b6a68d]">Claim Button Label</span>
          <input
            type="text"
            value={gear.claimButtonLabel}
            onChange={(e) => onChange({ ...gear, claimButtonLabel: e.target.value })}
            className="w-full px-3 py-2 rounded-lg bg-[#1b1612] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
          />
        </label>
      </div>
      <label className="block space-y-1">
        <span className="text-[11px] text-[#b6a68d]">Stat / Flavor Subtitle</span>
        <input
          type="text"
          value={gear.subtitle}
          onChange={(e) => onChange({ ...gear, subtitle: e.target.value })}
          className="w-full px-3 py-2 rounded-lg bg-[#1b1612] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
        />
      </label>
    </div>
  );

  const currentStage = draft.stages[stageKey];

  return (
    <div
      data-testid="intro-sequence-editor"
      className="h-full bg-[#120f0c] text-[#f4ead5] flex flex-col overflow-hidden"
    >
      {/* Top Studio Header */}
      <div className="px-4 sm:px-6 py-3.5 border-b border-[#e8ce9e]/15 bg-[#1b1612] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            data-testid="intro-editor-back-btn"
            onClick={onBack}
            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#241d17] hover:bg-[#2f261e] border border-[#e8ce9e]/16 text-xs font-medium text-[#f4ead5] flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft size={14} />
            <span>Studio</span>
          </button>
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-serif font-semibold text-[#f4ead5] truncate flex items-center gap-2">
              <Film size={17} className="text-[#dfb563] shrink-0" />
              <span>Interactive Intro Sequence Designer</span>
            </h1>
            <p className="text-[11px] text-[#9d8e77] truncate">
              Fixed 6-stage interactive mechanics · 100% editable story, guides, gear &amp; city chaos per Story Pack
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {saveBanner && (
            <span
              data-testid="intro-editor-save-toast"
              className="px-2.5 py-1 rounded-lg bg-emerald-950/60 border border-emerald-500/40 text-[11px] font-medium text-emerald-300 flex items-center gap-1"
            >
              <Check size={12} />
              <span>{saveBanner}</span>
            </span>
          )}

          <button
            type="button"
            data-testid="intro-editor-preview-btn"
            onClick={() => setIsPreviewOpen(true)}
            className="min-h-[38px] px-3.5 py-2 rounded-xl bg-[#241d17] hover:bg-[#2f261e] border border-[#dfb563]/45 text-xs font-semibold text-[#dfb563] flex items-center gap-1.5 cursor-pointer"
          >
            <Eye size={14} />
            <span>Preview Intro</span>
          </button>

          <button
            type="button"
            data-testid="intro-editor-reset-btn"
            onClick={handleReset}
            className="min-h-[38px] px-3 py-2 rounded-xl bg-[#241d17] hover:bg-[#2f261e] border border-[#e8ce9e]/16 text-xs font-medium text-[#b6a68d] hover:text-white flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw size={13} />
            <span>Reset Default</span>
          </button>

          <button
            type="button"
            data-testid="intro-editor-save-btn"
            onClick={handleSave}
            className="min-h-[38px] px-4 py-2 rounded-xl bg-[#dfb563] hover:bg-[#ecc981] text-[#120f0c] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Save size={14} />
            <span>Save Intro</span>
          </button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="flex-1 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* LEFT RAIL: Pack Intro Settings + 6 Fixed Mechanic Stages */}
        <div className="lg:col-span-4 xl:col-span-3 border-b lg:border-b-0 lg:border-r border-[#e8ce9e]/14 bg-[#17130f] overflow-y-auto p-4 space-y-4">
          {/* Global Toggle & Theme */}
          <div className="p-3.5 rounded-xl bg-[#1b1612] border border-[#e8ce9e]/14 space-y-3">
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <div>
                <div className="text-xs font-semibold text-[#f4ead5]">Auto-Launch on New Game</div>
                <div className="text-[11px] text-[#9d8e77]">Play automatically for new heroes</div>
              </div>
              <input
                type="checkbox"
                data-testid="intro-editor-enabled-toggle"
                checked={draft.enabled}
                onChange={(e) => {
                  setDraft((prev) => ({ ...prev, enabled: e.target.checked }));
                  setSaveBanner(null);
                }}
                className="w-4 h-4 accent-[#dfb563] cursor-pointer"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] text-[#b6a68d]">Prologue Title</span>
              <input
                type="text"
                data-testid="intro-editor-pack-title"
                value={draft.packTitle}
                onChange={(e) => {
                  setDraft((prev) => ({ ...prev, packTitle: e.target.value }));
                  setSaveBanner(null);
                }}
                className="w-full px-3 py-2 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] text-[#b6a68d]">Visual Theme Tone</span>
              <select
                value={draft.themeTone}
                onChange={(e) => {
                  setDraft((prev) => ({ ...prev, themeTone: e.target.value as IntroThemeTone }));
                  setSaveBanner(null);
                }}
                className="w-full px-3 py-2 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
              >
                <option value="NOIR_BATCAVE">Noir Batcave (Obsidian + Amber + Cyan)</option>
                <option value="ARCANE_CHRONICLE">Arcane Chronicle (Espresso + Antique Gold)</option>
                <option value="NEON_TACTICAL">Neon Tactical (Midnight + Cyan)</option>
              </select>
            </label>
          </div>

          {/* 6 Locked-Mechanic Stage Stepper */}
          <div className="space-y-1.5">
            <div className="text-[10px] font-mono uppercase tracking-widest text-[#9d8e77] px-1">
              Fixed 6-Stage Structure
            </div>
            {INTRO_STAGE_ORDER.map((meta) => {
              const isSelected = meta.index === selectedStageIndex;
              const stageObj = draft.stages[meta.key];
              return (
                <button
                  key={meta.key}
                  type="button"
                  data-testid={`intro-editor-stage-tab-${meta.index + 1}`}
                  onClick={() => setSelectedStageIndex(meta.index)}
                  className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer flex items-start gap-2.5 ${
                    isSelected
                      ? 'bg-[#dfb563]/15 border-[#dfb563] text-[#f4ead5]'
                      : 'bg-[#1b1612] hover:bg-[#241d17] border-[#e8ce9e]/12 text-[#b6a68d]'
                  }`}
                >
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                      isSelected
                        ? 'bg-[#dfb563] text-[#120f0c]'
                        : 'bg-[#120f0c] text-[#dfb563] border border-[#e8ce9e]/14'
                    }`}
                  >
                    {STAGE_ICONS[meta.key]}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-[#dfb563]">
                      {meta.mechanicBadge}
                    </div>
                    <div className="text-xs font-serif font-semibold text-[#f4ead5] truncate mt-0.5">
                      {stageObj.title}
                    </div>
                    <div className="text-[11px] text-[#9d8e77] line-clamp-1 mt-0.5">
                      {meta.editorSummary}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* RIGHT PANE: Stage Content Editor */}
        <div className="lg:col-span-8 xl:col-span-9 overflow-y-auto p-4 sm:p-6 space-y-5">
          {/* Stage Banner */}
          <div className="p-4 rounded-2xl bg-[#1b1612] border border-[#dfb563]/35 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-widest text-[#dfb563]">
                {activeStageMeta.mechanicBadge}
              </div>
              <h2 className="text-lg font-serif font-semibold text-[#f4ead5] mt-0.5">
                {currentStage.title}
              </h2>
              <p className="text-xs text-[#9d8e77] mt-0.5">{activeStageMeta.editorSummary}</p>
            </div>
          </div>

          {/* Common Narrative & Guide Fields */}
          <div className="p-4 rounded-2xl bg-[#1b1612] border border-[#e8ce9e]/14 space-y-3.5">
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#dfb563] font-semibold">
              Story Framing &amp; Guide Speaker
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-[11px] text-[#b6a68d]">Eyebrow Label</span>
                <input
                  type="text"
                  value={currentStage.eyebrow}
                  onChange={(e) =>
                    updateStage(stageKey, (s) => ({ ...s, eyebrow: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] text-[#b6a68d]">Stage Title</span>
                <input
                  type="text"
                  data-testid="intro-editor-stage-title-input"
                  value={currentStage.title}
                  onChange={(e) =>
                    updateStage(stageKey, (s) => ({ ...s, title: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] text-[#b6a68d]">Guide Speaker Name</span>
                <input
                  type="text"
                  value={currentStage.guideName}
                  onChange={(e) =>
                    updateStage(stageKey, (s) => ({ ...s, guideName: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] text-[#b6a68d]">Guide Subtitle / Role</span>
                <input
                  type="text"
                  value={currentStage.guideTitle}
                  onChange={(e) =>
                    updateStage(stageKey, (s) => ({ ...s, guideTitle: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] text-[#b6a68d]">Guide Portrait Token / URL</span>
                <input
                  type="text"
                  value={currentStage.guidePortrait}
                  onChange={(e) =>
                    updateStage(stageKey, (s) => ({ ...s, guidePortrait: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] text-[#b6a68d]">Stage Backdrop URL (optional)</span>
                <input
                  type="text"
                  value={currentStage.backdropUrl}
                  onChange={(e) =>
                    updateStage(stageKey, (s) => ({ ...s, backdropUrl: e.target.value }))
                  }
                  placeholder="/assets/gotham/asylum_alley_bg.jpg"
                  className="w-full px-3 py-2 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-[11px] text-[#b6a68d]">Story Beat Narrative</span>
              <textarea
                rows={3}
                data-testid="intro-editor-story-beat-input"
                value={currentStage.storyBeat}
                onChange={(e) =>
                  updateStage(stageKey, (s) => ({ ...s, storyBeat: e.target.value }))
                }
                className="w-full px-3 py-2 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/18 text-xs text-[#f4ead5] leading-relaxed"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] text-[#b6a68d]">Mechanic Tip (shown behind [!] How It Works button)</span>
              <textarea
                rows={2}
                value={currentStage.tipText}
                onChange={(e) =>
                  updateStage(stageKey, (s) => ({ ...s, tipText: e.target.value }))
                }
                className="w-full px-3 py-2 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
              />
            </label>
          </div>

          {/* STAGE 1 SPECIFIC: HYBRID CARD & CHOICES */}
          {stageKey === 'discoveryCard' && (
            <div className="p-4 rounded-2xl bg-[#1b1612] border border-[#e8ce9e]/14 space-y-4">
              <div className="text-[11px] font-mono uppercase tracking-wider text-[#dfb563] font-semibold">
                Hybrid Discovery Card &amp; Directional Choices
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-[11px] text-[#b6a68d]">Card Title</span>
                  <input
                    type="text"
                    value={draft.stages.discoveryCard.cardName}
                    onChange={(e) =>
                      updateStage('discoveryCard', (s) => ({ ...s, cardName: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] text-[#b6a68d]">Card Character PNG / Token</span>
                  <input
                    type="text"
                    value={draft.stages.discoveryCard.cardPortrait}
                    onChange={(e) =>
                      updateStage('discoveryCard', (s) => ({ ...s, cardPortrait: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-[11px] text-[#b6a68d]">Typewriter Card Dialogue</span>
                <textarea
                  rows={2}
                  value={draft.stages.discoveryCard.cardDialogue}
                  onChange={(e) =>
                    updateStage('discoveryCard', (s) => ({ ...s, cardDialogue: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
                />
              </label>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#f4ead5]">
                    Directional Options ({draft.stages.discoveryCard.choices.length}/4)
                  </span>
                  {draft.stages.discoveryCard.choices.length < 4 && (
                    <button
                      type="button"
                      onClick={() =>
                        updateStage('discoveryCard', (s) => ({
                          ...s,
                          choices: [
                            ...s.choices,
                            {
                              id: `choice_${Date.now()}`,
                              direction: 'DOWN',
                              label: 'Inspect Further',
                              responseSpeaker: s.guideName,
                              responseTitle: 'Signal Response',
                              responseText: 'The terminal responds to your input.',
                            },
                          ],
                        }))
                      }
                      className="px-2.5 py-1 rounded-lg bg-[#241d17] hover:bg-[#2f261e] border border-[#dfb563]/40 text-[11px] font-semibold text-[#dfb563] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus size={12} />
                      <span>Add Choice</span>
                    </button>
                  )}
                </div>

                {draft.stages.discoveryCard.choices.map((choice, idx) => (
                  <div
                    key={choice.id}
                    className="p-3 rounded-xl bg-[#120f0c] border border-[#e8ce9e]/14 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono text-[#dfb563]">Choice #{idx + 1}</span>
                      {draft.stages.discoveryCard.choices.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            updateStage('discoveryCard', (s) => ({
                              ...s,
                              choices: s.choices.filter((_, i) => i !== idx),
                            }))
                          }
                          className="text-rose-400 hover:text-rose-300 text-xs inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 size={12} />
                          <span>Remove</span>
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <select
                        value={choice.direction}
                        onChange={(e) =>
                          updateStage('discoveryCard', (s) => ({
                            ...s,
                            choices: s.choices.map((c, i) =>
                              i === idx
                                ? { ...c, direction: e.target.value as IntroCardChoice['direction'] }
                                : c
                            ),
                          }))
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-[#1b1612] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
                      >
                        {DIRECTION_OPTIONS.map((d) => (
                          <option key={d} value={d}>
                            Direction: {d}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={choice.label}
                        placeholder="Button / Swipe Label"
                        onChange={(e) =>
                          updateStage('discoveryCard', (s) => ({
                            ...s,
                            choices: s.choices.map((c, i) =>
                              i === idx ? { ...c, label: e.target.value } : c
                            ),
                          }))
                        }
                        className="sm:col-span-2 px-2.5 py-1.5 rounded-lg bg-[#1b1612] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={choice.responseSpeaker}
                        placeholder="Response Speaker"
                        onChange={(e) =>
                          updateStage('discoveryCard', (s) => ({
                            ...s,
                            choices: s.choices.map((c, i) =>
                              i === idx ? { ...c, responseSpeaker: e.target.value } : c
                            ),
                          }))
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-[#1b1612] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
                      />
                      <input
                        type="text"
                        value={choice.responseTitle}
                        placeholder="Response Headline"
                        onChange={(e) =>
                          updateStage('discoveryCard', (s) => ({
                            ...s,
                            choices: s.choices.map((c, i) =>
                              i === idx ? { ...c, responseTitle: e.target.value } : c
                            ),
                          }))
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-[#1b1612] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
                      />
                    </div>
                    <textarea
                      rows={2}
                      value={choice.responseText}
                      placeholder="Response dialogue text"
                      onChange={(e) =>
                        updateStage('discoveryCard', (s) => ({
                          ...s,
                          choices: s.choices.map((c, i) =>
                            i === idx ? { ...c, responseText: e.target.value } : c
                          ),
                        }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#1b1612] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* STAGE 2 SPECIFIC: D20 CHECK + RELIC #1 */}
          {stageKey === 'skillCheckGear' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#1b1612] border border-[#e8ce9e]/14 space-y-3">
                <div className="text-[11px] font-mono uppercase tracking-wider text-[#dfb563] font-semibold">
                  D20 Check Settings (Fail-Forward)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="block space-y-1">
                    <span className="text-[11px] text-[#b6a68d]">Check Title</span>
                    <input
                      type="text"
                      value={draft.stages.skillCheckGear.checkTitle}
                      onChange={(e) =>
                        updateStage('skillCheckGear', (s) => ({ ...s, checkTitle: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] text-[#b6a68d]">Attribute</span>
                    <select
                      value={draft.stages.skillCheckGear.attribute}
                      onChange={(e) =>
                        updateStage('skillCheckGear', (s) => ({
                          ...s,
                          attribute: e.target.value as Attribute,
                        }))
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
                    >
                      {ATTRIBUTE_OPTIONS.map((attr) => (
                        <option key={attr} value={attr}>
                          {attr.toUpperCase()}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] text-[#b6a68d]">Target DC (5–25)</span>
                    <input
                      type="number"
                      min={5}
                      max={25}
                      value={draft.stages.skillCheckGear.dc}
                      onChange={(e) =>
                        updateStage('skillCheckGear', (s) => ({
                          ...s,
                          dc: Math.max(5, Math.min(25, Number(e.target.value) || 11)),
                        }))
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-[11px] text-emerald-300">Success Headline</span>
                    <input
                      type="text"
                      value={draft.stages.skillCheckGear.successHeadline}
                      onChange={(e) =>
                        updateStage('skillCheckGear', (s) => ({ ...s, successHeadline: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] text-amber-300">Override (Fail-Forward) Headline</span>
                    <input
                      type="text"
                      value={draft.stages.skillCheckGear.overrideHeadline}
                      onChange={(e) =>
                        updateStage('skillCheckGear', (s) => ({ ...s, overrideHeadline: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <textarea
                    rows={2}
                    value={draft.stages.skillCheckGear.successText}
                    onChange={(e) =>
                      updateStage('skillCheckGear', (s) => ({ ...s, successText: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
                  />
                  <textarea
                    rows={2}
                    value={draft.stages.skillCheckGear.overrideText}
                    onChange={(e) =>
                      updateStage('skillCheckGear', (s) => ({ ...s, overrideText: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
                  />
                </div>
              </div>

              {renderGearEditor(
                draft.stages.skillCheckGear.gear,
                (nextGear) => updateStage('skillCheckGear', (s) => ({ ...s, gear: nextGear })),
                'Relic #1 Granted on Stage 2 (e.g., Tactical Bat-Cowl)'
              )}
            </div>
          )}

          {/* STAGE 3 SPECIFIC: HUD + RELIC #2 + BONUS CONSUMABLES */}
          {stageKey === 'hudAndGear' && (
            <div className="space-y-4">
              {renderGearEditor(
                draft.stages.hudAndGear.gear,
                (nextGear) => updateStage('hudAndGear', (s) => ({ ...s, gear: nextGear })),
                'Relic #2 Granted on Stage 3 (e.g., WayneTech Utility Belt)'
              )}

              <div className="p-4 rounded-2xl bg-[#1b1612] border border-[#e8ce9e]/14 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-[#dfb563] font-semibold">
                    Starter Consumables / Gadgets Included With Relic #2
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const fallback = consumableItems[0];
                      if (!fallback) return;
                      updateStage('hudAndGear', (s) => ({
                        ...s,
                        bonusConsumables: [
                          ...s.bonusConsumables,
                          {
                            itemId: fallback.id,
                            quantity: 1,
                            displayName: `${fallback.name} ×1`,
                          },
                        ],
                      }));
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[#241d17] hover:bg-[#2f261e] border border-[#dfb563]/40 text-[11px] font-semibold text-[#dfb563] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus size={12} />
                    <span>Add Item</span>
                  </button>
                </div>

                {draft.stages.hudAndGear.bonusConsumables.map((bundle, idx) => (
                  <div
                    key={`${bundle.itemId}_${idx}`}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center p-2.5 rounded-xl bg-[#120f0c] border border-[#e8ce9e]/12"
                  >
                    <select
                      value={bundle.itemId}
                      onChange={(e) => {
                        const chosen = consumableItems.find((i) => i.id === e.target.value);
                        updateStage('hudAndGear', (s) => ({
                          ...s,
                          bonusConsumables: s.bonusConsumables.map((b, i) =>
                            i === idx
                              ? {
                                  ...b,
                                  itemId: e.target.value,
                                  displayName: chosen ? `${chosen.name} ×${b.quantity}` : b.displayName,
                                }
                              : b
                          ),
                        }));
                      }}
                      className="sm:col-span-6 px-2.5 py-1.5 rounded-lg bg-[#1b1612] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
                    >
                      {consumableItems.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={bundle.quantity}
                      onChange={(e) => {
                        const qty = Math.max(1, Math.min(10, Number(e.target.value) || 1));
                        const chosen = consumableItems.find((i) => i.id === bundle.itemId);
                        updateStage('hudAndGear', (s) => ({
                          ...s,
                          bonusConsumables: s.bonusConsumables.map((b, i) =>
                            i === idx
                              ? {
                                  ...b,
                                  quantity: qty,
                                  displayName: chosen ? `${chosen.name} ×${qty}` : b.displayName,
                                }
                              : b
                          ),
                        }));
                      }}
                      className="sm:col-span-2 px-2.5 py-1.5 rounded-lg bg-[#1b1612] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
                    />
                    <input
                      type="text"
                      value={bundle.displayName}
                      onChange={(e) =>
                        updateStage('hudAndGear', (s) => ({
                          ...s,
                          bonusConsumables: s.bonusConsumables.map((b, i) =>
                            i === idx ? { ...b, displayName: e.target.value } : b
                          ),
                        }))
                      }
                      className="sm:col-span-3 px-2.5 py-1.5 rounded-lg bg-[#1b1612] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
                    />
                    <button
                      type="button"
                      aria-label="Remove consumable"
                      onClick={() =>
                        updateStage('hudAndGear', (s) => ({
                          ...s,
                          bonusConsumables: s.bonusConsumables.filter((_, i) => i !== idx),
                        }))
                      }
                      className="sm:col-span-1 text-rose-400 hover:text-rose-300 flex justify-center cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* STAGE 4 SPECIFIC: RELIC #3 + COMBAT DRILL */}
          {stageKey === 'suitAndCombatDrill' && (
            <div className="space-y-4">
              {renderGearEditor(
                draft.stages.suitAndCombatDrill.gear,
                (nextGear) => updateStage('suitAndCombatDrill', (s) => ({ ...s, gear: nextGear })),
                'Relic #3 Granted on Stage 4 (e.g., Kevlar Nomex Batsuit)'
              )}

              <div className="p-4 rounded-2xl bg-[#1b1612] border border-[#e8ce9e]/14 space-y-3">
                <div className="text-[11px] font-mono uppercase tracking-wider text-[#dfb563] font-semibold">
                  Holographic / Sparring Combat Drill
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="block space-y-1">
                    <span className="text-[11px] text-[#b6a68d]">Drill Opponent Name</span>
                    <input
                      type="text"
                      value={draft.stages.suitAndCombatDrill.drillEnemyName}
                      onChange={(e) =>
                        updateStage('suitAndCombatDrill', (s) => ({
                          ...s,
                          drillEnemyName: e.target.value,
                        }))
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] text-[#b6a68d]">Opponent Portrait</span>
                    <input
                      type="text"
                      value={draft.stages.suitAndCombatDrill.drillEnemyPortrait}
                      onChange={(e) =>
                        updateStage('suitAndCombatDrill', (s) => ({
                          ...s,
                          drillEnemyPortrait: e.target.value,
                        }))
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] text-[#b6a68d]">Drill Enemy HP (10–80)</span>
                    <input
                      type="number"
                      min={10}
                      max={80}
                      value={draft.stages.suitAndCombatDrill.drillEnemyMaxHp}
                      onChange={(e) =>
                        updateStage('suitAndCombatDrill', (s) => ({
                          ...s,
                          drillEnemyMaxHp: Math.max(10, Math.min(80, Number(e.target.value) || 20)),
                        }))
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
                    />
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="text-[11px] text-[#b6a68d]">Enemy Telegraph Banner</span>
                  <input
                    type="text"
                    value={draft.stages.suitAndCombatDrill.drillEnemyTelegraph}
                    onChange={(e) =>
                      updateStage('suitAndCombatDrill', (s) => ({
                        ...s,
                        drillEnemyTelegraph: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] text-[#b6a68d]">Drill Victory Message</span>
                  <textarea
                    rows={2}
                    value={draft.stages.suitAndCombatDrill.drillVictoryText}
                    onChange={(e) =>
                      updateStage('suitAndCombatDrill', (s) => ({
                        ...s,
                        drillVictoryText: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
                  />
                </label>
              </div>
            </div>
          )}

          {/* STAGE 5 SPECIFIC: SIGNAL CLIMAX & CITY CHAOS */}
          {stageKey === 'signalClimax' && (
            <div className="p-4 rounded-2xl bg-[#1b1612] border border-[#e8ce9e]/14 space-y-4">
              <div className="text-[11px] font-mono uppercase tracking-wider text-[#dfb563] font-semibold">
                Inciting Signal Trigger &amp; Faction Chaos Dispatches
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-[11px] text-[#b6a68d]">Primary Signal Button Label</span>
                  <input
                    type="text"
                    data-testid="intro-editor-signal-btn-input"
                    value={draft.stages.signalClimax.signalButtonLabel}
                    onChange={(e) =>
                      updateStage('signalClimax', (s) => ({
                        ...s,
                        signalButtonLabel: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] text-[#b6a68d]">Ignited Headline</span>
                  <input
                    type="text"
                    value={draft.stages.signalClimax.signalIgnitedTitle}
                    onChange={(e) =>
                      updateStage('signalClimax', (s) => ({
                        ...s,
                        signalIgnitedTitle: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-[11px] text-[#b6a68d]">Ignited Subtitle</span>
                <textarea
                  rows={2}
                  value={draft.stages.signalClimax.signalIgnitedSubtitle}
                  onChange={(e) =>
                    updateStage('signalClimax', (s) => ({
                      ...s,
                      signalIgnitedSubtitle: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] text-[#b6a68d]">Realm Chronicle Entry Recorded on Completion</span>
                <textarea
                  rows={2}
                  value={draft.stages.signalClimax.chronicleEntry}
                  onChange={(e) =>
                    updateStage('signalClimax', (s) => ({
                      ...s,
                      chronicleEntry: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
                />
              </label>

              <div className="space-y-3">
                <div className="text-xs font-semibold text-[#f4ead5]">
                  Faction &amp; District Reactions ({draft.stages.signalClimax.reactions.length})
                </div>
                {draft.stages.signalClimax.reactions.map((react, idx) => (
                  <div
                    key={react.id}
                    className="p-3 rounded-xl bg-[#120f0c] border border-[#e8ce9e]/14 space-y-2"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={react.factionName}
                        placeholder="Faction Name"
                        onChange={(e) =>
                          updateStage('signalClimax', (s) => ({
                            ...s,
                            reactions: s.reactions.map((r, i) =>
                              i === idx ? { ...r, factionName: e.target.value } : r
                            ),
                          }))
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-[#1b1612] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
                      />
                      <input
                        type="text"
                        value={react.district}
                        placeholder="District"
                        onChange={(e) =>
                          updateStage('signalClimax', (s) => ({
                            ...s,
                            reactions: s.reactions.map((r, i) =>
                              i === idx ? { ...r, district: e.target.value } : r
                            ),
                          }))
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-[#1b1612] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
                      />
                      <select
                        value={react.tone}
                        onChange={(e) =>
                          updateStage('signalClimax', (s) => ({
                            ...s,
                            reactions: s.reactions.map((r, i) =>
                              i === idx
                                ? { ...r, tone: e.target.value as IntroSignalReaction['tone'] }
                                : r
                            ),
                          }))
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-[#1b1612] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
                      >
                        {TONE_OPTIONS.map((t) => (
                          <option key={t} value={t}>
                            Tone: {t}
                          </option>
                        ))}
                      </select>
                    </div>
                    <input
                      type="text"
                      value={react.headline}
                      placeholder="Reaction Headline"
                      onChange={(e) =>
                        updateStage('signalClimax', (s) => ({
                          ...s,
                          reactions: s.reactions.map((r, i) =>
                            i === idx ? { ...r, headline: e.target.value } : r
                          ),
                        }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#1b1612] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
                    />
                    <textarea
                      rows={2}
                      value={react.detail}
                      placeholder="Reaction detail quote"
                      onChange={(e) =>
                        updateStage('signalClimax', (s) => ({
                          ...s,
                          reactions: s.reactions.map((r, i) =>
                            i === idx ? { ...r, detail: e.target.value } : r
                          ),
                        }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#1b1612] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* STAGE 6 SPECIFIC: LAUNCH CTA & HIGHLIGHTS */}
          {stageKey === 'campaignLaunch' && (
            <div className="p-4 rounded-2xl bg-[#1b1612] border border-[#e8ce9e]/14 space-y-3">
              <div className="text-[11px] font-mono uppercase tracking-wider text-[#dfb563] font-semibold">
                Final Launch Button &amp; Campaign Highlights
              </div>

              <label className="block space-y-1">
                <span className="text-[11px] text-[#b6a68d]">Final Launch Button Label</span>
                <input
                  type="text"
                  value={draft.stages.campaignLaunch.launchButtonLabel}
                  onChange={(e) =>
                    updateStage('campaignLaunch', (s) => ({
                      ...s,
                      launchButtonLabel: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
                />
              </label>

              {draft.stages.campaignLaunch.systemHighlights.map((hl, idx) => (
                <div
                  key={`hl_${idx}`}
                  className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-2.5 rounded-xl bg-[#120f0c] border border-[#e8ce9e]/12"
                >
                  <input
                    type="text"
                    value={hl.label}
                    onChange={(e) =>
                      updateStage('campaignLaunch', (s) => ({
                        ...s,
                        systemHighlights: s.systemHighlights.map((item, i) =>
                          i === idx ? { ...item, label: e.target.value } : item
                        ),
                      }))
                    }
                    className="px-2.5 py-1.5 rounded-lg bg-[#1b1612] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
                  />
                  <input
                    type="text"
                    value={hl.detail}
                    onChange={(e) =>
                      updateStage('campaignLaunch', (s) => ({
                        ...s,
                        systemHighlights: s.systemHighlights.map((item, i) =>
                          i === idx ? { ...item, detail: e.target.value } : item
                        ),
                      }))
                    }
                    className="sm:col-span-2 px-2.5 py-1.5 rounded-lg bg-[#1b1612] border border-[#e8ce9e]/18 text-xs text-[#f4ead5]"
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Live Sandbox Preview Modal */}
      {isPreviewOpen && (
        <IntroSequenceModal
          isOpen={isPreviewOpen}
          config={draft}
          mode="EDITOR_PREVIEW"
          onComplete={() => setIsPreviewOpen(false)}
          onSkip={() => setIsPreviewOpen(false)}
        />
      )}
    </div>
  );
};
