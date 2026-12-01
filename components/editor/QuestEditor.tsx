import React, { useState, useEffect, useMemo } from 'react';
import {
  ActionDefinition,
  ActionEffect,
  ActionOutcome,
  Agent,
  Attribute,
  CustomAudioAsset,
  FactionDefinition,
  ItemDefinition,
  NarrativeScene,
  QuestCondition,
  QuestConditionType,
  QuestDefinition,
  QuestStepCard,
  QuestStepOption,
  StoryTreeNode,
  StoryWorldChange,
  WorldNode,
} from '../../types';
import { modService } from '../../services/modService';
import { assetService, BACKGROUND_TEMPLATE_LIST } from '../../services/assetService';
import { useGame } from '../../context/GameContext';
import { EffectListEditor } from './shared/VariableRuleBuilder';
import { CombatOutcomesSection } from './shared/UniversalEffectEditors';
import {
  ArrowLeft,
  Plus,
  Trash2,
  Save,
  ScrollText,
  ArrowUp,
  ArrowDown,
  CheckCircle2,
  User,
  MapPin,
  Dices,
  Swords,
  Search,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';

interface QuestEditorProps {
  initialSelectedId?: string | null;
  onBack: () => void;
}

const CONDITION_TYPES: QuestConditionType[] = [
  'MIN_LEVEL',
  'COMPLETED_QUEST_ID',
  'LOCATION_ID',
  'MIN_POWER',
  'MIN_LOCATION_STABILITY',
  'HAS_ITEM',
  'HAS_FACTION',
  'PRESENT_AGENT_ID',
];

const ATTRIBUTE_LIST: Attribute[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

const PORTRAIT_PRESETS = [
  'elder.png',
  'guard.png',
  'merchant.png',
  'alchemist.png',
  'bandit.png',
  'wolf.png',
  'goblin.png',
  'skeleton.png',
  'dragon.png',
];

const createEmptyQuest = (): QuestDefinition => {
  const id = `quest_custom_${Date.now()}`;
  return {
    id,
    title: 'New Narrative Quest',
    summary: 'Describe the overarching story arc and objective of this quest.',
    conditions: [{ type: 'MIN_LEVEL', value: 1 }],
    starterCard: {
      title: 'A Stranger’s Urgent Plea',
      npcName: 'Wayward Messenger',
      locationId: 'crossroads',
      icon: 'elder.png',
      description:
        'A breathless messenger approaches you with a sealed parchment and asks for your aid.',
      acceptLabel: 'Accept Quest',
      refuseLabel: 'Refuse',
    },
    rewards: {
      gold: 100,
      xp: 80,
      itemIds: [],
    },
    steps: [
      {
        id: `${id}_step_1`,
        stepNumber: 1,
        title: 'Step 1: The First Clue',
        objective: 'Investigate the starting clue and decide how to proceed.',
        interactionType: 'LOCATION',
        targetName: 'Old Crossroads Milestone',
        icon: 'guard.png',
        description: 'You arrive at the scene and examine the tracks left behind.',
        options: [
          {
            id: `${id}_opt_1`,
            label: 'Follow the trail forward',
            nextStepIndex: 'COMPLETE',
            xpDelta: 25,
            resultLog: 'You follow the trail and complete the objective!',
          },
          {
            id: `${id}_opt_2`,
            label: 'Inspect the surroundings carefully (WIS DC 10)',
            isCheck: true,
            checkAttribute: 'wis',
            difficultyClass: 10,
            nextStepIndex: 'COMPLETE',
            xpDelta: 35,
            resultLog: 'Your keen eyes uncover an extra clue before completing the objective!',
          },
        ],
      },
    ],
  };
};

export const QuestEditor: React.FC<QuestEditorProps> = ({ initialSelectedId, onBack }) => {
  const { actions } = useGame();
  const [quests, setQuests] = useState<QuestDefinition[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [formData, setFormData] = useState<QuestDefinition>(() => createEmptyQuest());
  const [search, setSearch] = useState('');
  const [expandedStepIdx, setExpandedStepIdx] = useState<number>(0);
  const [toast, setToast] = useState<string | null>(null);

  const allAgentsMap = useMemo(() => modService.getAllAgentsAndMobs(), [quests]);
  const worldNodesMap = useMemo(() => modService.getMergedWorldNodes(), [quests]);
  const factionsList = useMemo<FactionDefinition[]>(() => modService.getMergedFactions(), [quests]);
  const itemsMap = useMemo<Record<string, ItemDefinition>>(() => modService.getMergedItems(), [quests]);
  const storyNodesList = useMemo<StoryTreeNode[]>(() => modService.getMergedStoryNodes(), [quests]);
  const actionsMap = useMemo<Record<string, ActionDefinition>>(() => modService.getMergedActions(), [quests]);
  const narrativesList = useMemo<NarrativeScene[]>(() => modService.getMergedNarratives(), [quests]);
  const customAudioAssets = useMemo<CustomAudioAsset[]>(() => modService.getCustomAudioAssets(), [quests]);
  const customBackgrounds = useMemo(() => modService.getCustomBackgrounds(), [quests]);
  const npcList = useMemo(
    () => (Object.values(allAgentsMap) as Agent[]).filter((a) => a.id !== 'player'),
    [allAgentsMap]
  );
  const monsterList = useMemo(
    () => (Object.values(allAgentsMap) as Agent[]).filter((a) => a.type === 'MONSTER'),
    [allAgentsMap]
  );

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3000);
  };

  const refreshQuests = (targetSelectId?: string | null) => {
    const merged = modService.getMergedQuests();
    setQuests(merged);

    if (targetSelectId === '__NEW__') {
      const fresh = createEmptyQuest();
      setSelectedId(fresh.id);
      setFormData(fresh);
      setExpandedStepIdx(0);
      return;
    }

    const chosen =
      merged.find((q) => q.id === (targetSelectId || selectedId)) || merged[0];
    if (chosen) {
      setSelectedId(chosen.id);
      setFormData(JSON.parse(JSON.stringify(chosen)));
      setExpandedStepIdx(0);
    } else {
      const fresh = createEmptyQuest();
      setSelectedId(fresh.id);
      setFormData(fresh);
    }
  };

  useEffect(() => {
    refreshQuests(initialSelectedId);
  }, [initialSelectedId]);

  const handleSelectQuest = (quest: QuestDefinition) => {
    setSelectedId(quest.id);
    setFormData(JSON.parse(JSON.stringify(quest)));
    setExpandedStepIdx(0);
  };

  const handleCreateNew = () => {
    const fresh = createEmptyQuest();
    setSelectedId(fresh.id);
    setFormData(fresh);
    setExpandedStepIdx(0);
    showToast('Created new quest draft — click Save Quest to persist.');
  };

  const handleSaveQuest = () => {
    const normalizedSteps = (formData.steps || []).map((step, idx) => ({
      ...step,
      stepNumber: idx + 1,
      options:
        step.options && step.options.length >= 1
          ? step.options.slice(0, 4)
          : [
              {
                id: `opt_${Date.now()}_${idx}_a`,
                label: 'Continue Story',
                nextStepIndex: idx + 1 >= formData.steps.length ? 'COMPLETE' : 'NEXT',
              },
            ],
    }));

    const cleaned: QuestDefinition = {
      ...formData,
      steps: normalizedSteps,
    };

    modService.upsertQuest(cleaned);
    actions.reloadMods();
    refreshQuests(cleaned.id);
    showToast(`Saved quest "${cleaned.title}" (${cleaned.steps.length} steps)`);
  };

  const handleDeleteQuest = (id: string) => {
    modService.deleteQuest(id);
    actions.reloadMods();
    const remaining = modService.getMergedQuests();
    setQuests(remaining);
    if (remaining.length > 0) {
      handleSelectQuest(remaining[0]);
    } else {
      handleCreateNew();
    }
    showToast(`Removed quest "${id}"`);
  };

  // --- CONDITION HELPERS ---
  const handleAddCondition = () => {
    const nextCond: QuestCondition = { type: 'MIN_LEVEL', value: 1 };
    setFormData((prev) => ({
      ...prev,
      conditions: [...(prev.conditions || []), nextCond],
    }));
  };

  const handleUpdateCondition = (idx: number, updates: Partial<QuestCondition>) => {
    setFormData((prev) => ({
      ...prev,
      conditions: prev.conditions.map((c, i) => (i === idx ? { ...c, ...updates } : c)),
    }));
  };

  const handleRemoveCondition = (idx: number) => {
    setFormData((prev) => ({
      ...prev,
      conditions: prev.conditions.filter((_, i) => i !== idx),
    }));
  };

  // --- STEP HELPERS ---
  const handleAddStep = () => {
    const nextNum = formData.steps.length + 1;
    const newStep: QuestStepCard = {
      id: `${formData.id}_step_${Date.now()}`,
      stepNumber: nextNum,
      title: `Step ${nextNum}: New Narrative Encounter`,
      objective: 'Define the player objective for this quest card.',
      interactionType: 'NPC',
      targetName: 'Encounter Target',
      icon: 'guard.png',
      description: 'Write the story narrative for this quest card...',
      options: [
        {
          id: `opt_${Date.now()}_1`,
          label: 'Proceed to next step',
          nextStepIndex: 'NEXT',
          xpDelta: 15,
          resultLog: 'You advance to the next stage of the quest.',
        },
        {
          id: `opt_${Date.now()}_2`,
          label: 'Scout ahead carefully (WIS DC 10)',
          isCheck: true,
          checkAttribute: 'wis',
          difficultyClass: 10,
          nextStepIndex: 'NEXT',
          xpDelta: 25,
          resultLog: 'You spot a safer path and advance to the next stage.',
        },
      ],
    };

    setFormData((prev) => ({
      ...prev,
      steps: [...prev.steps, newStep],
    }));
    setExpandedStepIdx(formData.steps.length);
  };

  const handleRemoveStep = (idx: number) => {
    if (formData.steps.length <= 1) {
      showToast('A quest must have at least 1 quest step card.');
      return;
    }
    setFormData((prev) => ({
      ...prev,
      steps: prev.steps
        .filter((_, i) => i !== idx)
        .map((s, i) => ({ ...s, stepNumber: i + 1 })),
    }));
    setExpandedStepIdx((prev) => Math.max(0, Math.min(prev, formData.steps.length - 2)));
  };

  const handleMoveStep = (idx: number, direction: -1 | 1) => {
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= formData.steps.length) return;
    setFormData((prev) => {
      const copy = [...prev.steps];
      const [moved] = copy.splice(idx, 1);
      copy.splice(targetIdx, 0, moved);
      return {
        ...prev,
        steps: copy.map((s, i) => ({ ...s, stepNumber: i + 1 })),
      };
    });
    setExpandedStepIdx(targetIdx);
  };

  const handleUpdateStep = (idx: number, updates: Partial<QuestStepCard>) => {
    setFormData((prev) => ({
      ...prev,
      steps: prev.steps.map((s, i) => (i === idx ? { ...s, ...updates } : s)),
    }));
  };

  // --- STEP OPTION HELPERS ---
  const handleAddStepOption = (stepIdx: number) => {
    const step = formData.steps[stepIdx];
    if (!step) return;
    if (step.options.length >= 4) {
      showToast('Each Quest Card supports up to 4 directional options.');
      return;
    }
    const newOpt: QuestStepOption = {
      id: `opt_${Date.now()}_${step.options.length + 1}`,
      label: `Option ${step.options.length + 1}`,
      nextStepIndex: stepIdx === formData.steps.length - 1 ? 'COMPLETE' : 'NEXT',
      resultLog: 'You make your choice and press onward.',
    };
    handleUpdateStep(stepIdx, { options: [...step.options, newOpt] });
  };

  const handleUpdateStepOption = (
    stepIdx: number,
    optIdx: number,
    updates: Partial<QuestStepOption>
  ) => {
    const step = formData.steps[stepIdx];
    if (!step) return;
    const nextOptions = step.options.map((o, i) => (i === optIdx ? { ...o, ...updates } : o));
    handleUpdateStep(stepIdx, { options: nextOptions });
  };

  const handleRemoveStepOption = (stepIdx: number, optIdx: number) => {
    const step = formData.steps[stepIdx];
    if (!step) return;
    if (step.options.length <= 1) {
      showToast('Each Quest Card requires at least 1 option (and at most 4).');
      return;
    }
    handleUpdateStep(stepIdx, {
      options: step.options.filter((_, i) => i !== optIdx),
    });
  };

  const filteredQuests = useMemo(
    () =>
      quests.filter(
        (q) =>
          q.title.toLowerCase().includes(search.toLowerCase()) ||
          q.id.toLowerCase().includes(search.toLowerCase())
      ),
    [quests, search]
  );

  return (
    <div className="flex flex-col h-full bg-stone-950 text-stone-200 overflow-hidden">
      {/* Top Bar */}
      <div className="px-4 py-3 border-b border-stone-800 bg-stone-900 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 text-stone-300 hover:text-white bg-stone-800 hover:bg-stone-700 px-3 py-1.5 rounded-lg border border-stone-700 text-xs font-bold uppercase tracking-wider"
          >
            <ArrowLeft size={15} /> Back
          </button>
          <div>
            <h1 className="text-base md:text-lg font-serif font-bold text-rpg-gold tracking-wider flex items-center gap-2">
              <ScrollText size={18} /> QUEST & NARRATIVE CAMPAIGN EDITOR
            </h1>
            <p className="text-[10px] text-stone-400">
              Design Quest Starter Cards, Prerequisites, and Ordered Multi-Step Quest Cards
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {toast && (
            <div className="flex items-center gap-1.5 bg-emerald-950/90 border border-emerald-700 text-emerald-300 px-3 py-1.5 rounded-lg text-xs font-medium">
              <CheckCircle2 size={14} />
              <span>{toast}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleCreateNew}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700 text-xs font-bold uppercase tracking-wider"
          >
            <Plus size={14} /> New Quest
          </button>

          <button
            type="button"
            onClick={handleSaveQuest}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-rpg-gold hover:bg-amber-400 text-stone-950 font-bold text-xs uppercase tracking-wider shadow"
          >
            <Save size={14} /> Save Quest
          </button>
        </div>
      </div>

      {/* Main Split Body */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
        {/* Left Sidebar: Existing Quests */}
        <div className="w-full md:w-72 border-b md:border-b-0 md:border-r border-stone-800 bg-stone-900/60 flex flex-col shrink-0 max-h-56 md:max-h-none">
          <div className="p-3 border-b border-stone-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                Existing Quests ({quests.length})
              </span>
            </div>
            <div className="relative">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter quests..."
                className="w-full bg-stone-950 border border-stone-800 rounded-lg pl-7 pr-2.5 py-1 text-xs text-white outline-none focus:border-rpg-gold"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
            {filteredQuests.map((q) => {
              const isSelected = q.id === formData.id;
              return (
                <div
                  key={q.id}
                  onClick={() => handleSelectQuest(q)}
                  className={`p-2.5 rounded-xl border cursor-pointer transition-all flex items-center justify-between gap-2 ${
                    isSelected
                      ? 'bg-amber-950/35 border-rpg-gold text-white'
                      : 'bg-stone-950/70 border-stone-800/80 text-stone-300 hover:bg-stone-900'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-serif font-bold text-xs truncate">{q.title}</div>
                    <div className="text-[10px] font-mono text-stone-400 flex items-center gap-2 mt-0.5">
                      <span className="text-rpg-gold">{q.steps.length} Steps</span>
                      <span>·</span>
                      <span className="truncate">{q.id}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteQuest(q.id);
                    }}
                    className="p-1.5 rounded-lg text-stone-500 hover:text-red-400 hover:bg-red-950/40 shrink-0"
                    title="Delete Quest"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Editor Area */}
        <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6">
          {/* Section 1: Quest Overview & Completion Rewards */}
          <div className="bg-stone-900 border border-stone-800 rounded-2xl p-4 space-y-4">
            <h2 className="text-xs font-bold uppercase tracking-widest text-rpg-gold">
              1. Quest Identity & Completion Rewards
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[10px] font-bold uppercase text-stone-400 mb-1">
                  Quest ID
                </label>
                <input
                  type="text"
                  value={formData.id}
                  onChange={(e) => setFormData((prev) => ({ ...prev, id: e.target.value }))}
                  className="w-full bg-stone-950 border border-stone-800 rounded-lg px-3 py-1.5 text-xs font-mono text-amber-300"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-[10px] font-bold uppercase text-stone-400 mb-1">
                  Quest Title
                </label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData((prev) => ({ ...prev, title: e.target.value }))}
                  className="w-full bg-stone-950 border border-stone-800 rounded-lg px-3 py-1.5 text-sm font-serif font-bold text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-stone-400 mb-1">
                Campaign Summary
              </label>
              <textarea
                rows={2}
                value={formData.summary}
                onChange={(e) => setFormData((prev) => ({ ...prev, summary: e.target.value }))}
                className="w-full bg-stone-950 border border-stone-800 rounded-lg p-2.5 text-xs text-stone-200"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[10px] font-bold uppercase text-stone-400 mb-1">
                  Completion Gold Reward
                </label>
                <input
                  type="number"
                  value={formData.rewards.gold}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      rewards: { ...prev.rewards, gold: Number(e.target.value) || 0 },
                    }))
                  }
                  className="w-full bg-stone-950 border border-stone-800 rounded-lg px-3 py-1.5 text-xs text-amber-300 font-bold"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-stone-400 mb-1">
                  Completion XP Reward
                </label>
                <input
                  type="number"
                  value={formData.rewards.xp}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      rewards: { ...prev.rewards, xp: Number(e.target.value) || 0 },
                    }))
                  }
                  className="w-full bg-stone-950 border border-stone-800 rounded-lg px-3 py-1.5 text-xs text-emerald-300 font-bold"
                />
              </div>

              <div className="col-span-2 sm:col-span-1">
                <label className="block text-[10px] font-bold uppercase text-stone-400 mb-1">
                  Reward Item IDs (comma-sep)
                </label>
                <input
                  type="text"
                  value={(formData.rewards.itemIds || []).join(', ')}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      rewards: {
                        ...prev.rewards,
                        itemIds: e.target.value
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean),
                      },
                    }))
                  }
                  placeholder="health_potion"
                  className="w-full bg-stone-950 border border-stone-800 rounded-lg px-3 py-1.5 text-xs font-mono text-stone-300"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Quest Starter Conditions */}
          <div className="bg-stone-900 border border-stone-800 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xs font-bold uppercase tracking-widest text-rpg-gold">
                  2. Quest Starter Conditions (World, NPC & Quest Prerequisites)
                </h2>
                <p className="text-[11px] text-stone-400">
                  All conditions below must be satisfied for the Quest Starter Card to appear in the deck.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddCondition}
                className="px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs font-bold text-rpg-gold border border-stone-700 flex items-center gap-1"
              >
                <Plus size={13} /> Add Condition
              </button>
            </div>

            {formData.conditions.length === 0 ? (
              <div className="text-xs text-stone-500 italic">
                No conditions set — Quest Starter Card is always eligible.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {formData.conditions.map((cond, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded-xl bg-stone-950 border border-stone-800 flex items-center gap-2"
                  >
                    <select
                      value={cond.type}
                      onChange={(e) =>
                        handleUpdateCondition(idx, {
                          type: e.target.value as QuestConditionType,
                        })
                      }
                      className="bg-stone-900 border border-stone-700 rounded-lg px-2 py-1 text-xs font-mono text-amber-300"
                    >
                      {CONDITION_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>

                    <input
                      type="text"
                      value={cond.value}
                      onChange={(e) => {
                        const raw = e.target.value;
                        const num = Number(raw);
                        handleUpdateCondition(idx, {
                          value: !Number.isNaN(num) && raw.trim() !== '' ? num : raw,
                        });
                      }}
                      placeholder="Value (e.g. 1, crossroads, quest_id)"
                      className="flex-1 bg-stone-900 border border-stone-700 rounded-lg px-2.5 py-1 text-xs text-white"
                    />

                    <button
                      type="button"
                      onClick={() => handleRemoveCondition(idx)}
                      className="p-1 text-stone-500 hover:text-red-400"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Section 3: Quest Starter Card */}
          <div className="bg-stone-900 border border-amber-700/40 rounded-2xl p-4 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xs font-bold uppercase tracking-widest text-rpg-gold">
                  3. Quest Starter Card (Injected into Location Deck with Accept & Refuse)
                </h2>
                <p className="text-[11px] text-stone-400">
                  This starter card is shuffled into the deck when conditions are met. Accepting opens the Quest Theater.
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-4 items-start">
              <div className="w-20 h-20 rounded-xl overflow-hidden border-2 border-rpg-gold bg-stone-950 shrink-0">
                <img
                  src={assetService.getAvatarUrl(formData.starterCard.icon)}
                  alt={formData.starterCard.title}
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-3 w-full">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-stone-400 mb-1">
                    Starter Card Title
                  </label>
                  <input
                    type="text"
                    value={formData.starterCard.title}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        starterCard: { ...prev.starterCard, title: e.target.value },
                      }))
                    }
                    className="w-full bg-stone-950 border border-stone-800 rounded-lg px-2.5 py-1.5 text-xs font-bold text-white"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-stone-400 mb-1">
                    Quest Giver / NPC Name
                  </label>
                  <input
                    type="text"
                    value={formData.starterCard.npcName}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        starterCard: { ...prev.starterCard, npcName: e.target.value },
                      }))
                    }
                    className="w-full bg-stone-950 border border-stone-800 rounded-lg px-2.5 py-1.5 text-xs text-stone-200"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-stone-400 mb-1">
                    Card Portrait
                  </label>
                  <select
                    value={formData.starterCard.icon}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        starterCard: { ...prev.starterCard, icon: e.target.value },
                      }))
                    }
                    className="w-full bg-stone-950 border border-stone-800 rounded-lg px-2.5 py-1.5 text-xs text-amber-300"
                  >
                    {PORTRAIT_PRESETS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-stone-400 mb-1">
                Starter Narrative Pitch
              </label>
              <textarea
                rows={2}
                value={formData.starterCard.description}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    starterCard: { ...prev.starterCard, description: e.target.value },
                  }))
                }
                className="w-full bg-stone-950 border border-stone-800 rounded-lg p-2.5 text-xs text-stone-200"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[10px] font-bold uppercase text-stone-400 mb-1">
                  Linked Giver NPC (for TARGET effects)
                </label>
                <select
                  value={formData.starterCard.targetAgentId || ''}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      starterCard: {
                        ...prev.starterCard,
                        targetAgentId: e.target.value || undefined,
                      },
                    }))
                  }
                  className="w-full bg-stone-950 border border-stone-800 rounded-lg px-2.5 py-1.5 text-xs text-stone-200"
                >
                  <option value="">Auto-match by NPC Name</option>
                  {npcList.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.role || a.type})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-emerald-400 mb-1">
                  Accept Option Label (Swipe Right)
                </label>
                <input
                  type="text"
                  value={formData.starterCard.acceptLabel}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      starterCard: { ...prev.starterCard, acceptLabel: e.target.value },
                    }))
                  }
                  className="w-full bg-stone-950 border border-emerald-800/60 rounded-lg px-2.5 py-1.5 text-xs font-bold text-emerald-300"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-rose-400 mb-1">
                  Refuse Option Label (Swipe Left)
                </label>
                <input
                  type="text"
                  value={formData.starterCard.refuseLabel}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      starterCard: { ...prev.starterCard, refuseLabel: e.target.value },
                    }))
                  }
                  className="w-full bg-stone-950 border border-rose-800/60 rounded-lg px-2.5 py-1.5 text-xs font-bold text-rose-300"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-2 border-t border-stone-800/80">
              <div className="p-2.5 rounded-xl bg-emerald-950/15 border border-emerald-900/40 space-y-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                  On Accept: Universal World &amp; Narrative Changes
                </div>
                <EffectListEditor
                  effects={formData.starterCard.acceptEffects || []}
                  onChange={(nextEffects: ActionEffect[]) =>
                    setFormData((prev) => ({
                      ...prev,
                      starterCard: {
                        ...prev.starterCard,
                        acceptEffects: nextEffects.length > 0 ? nextEffects : undefined,
                      },
                    }))
                  }
                  agents={allAgentsMap}
                  worldNodes={worldNodesMap}
                  factions={factionsList}
                  items={itemsMap}
                  storyNodes={storyNodesList}
                  actionsMap={actionsMap}
                  narratives={narrativesList}
                  quests={quests}
                  customAudioAssets={customAudioAssets}
                  addButtonLabel="Add Accept Change"
                  emptyText="Optional: change NPCs/PNGs/attached options, locations, music, or play a cinematic when accepting."
                  testIdPrefix="quest-starter-accept-effects"
                />
              </div>

              <div className="p-2.5 rounded-xl bg-rose-950/15 border border-rose-900/40 space-y-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-rose-300">
                  On Refuse: Universal World &amp; Narrative Changes
                </div>
                <EffectListEditor
                  effects={formData.starterCard.refuseEffects || []}
                  onChange={(nextEffects: ActionEffect[]) =>
                    setFormData((prev) => ({
                      ...prev,
                      starterCard: {
                        ...prev.starterCard,
                        refuseEffects: nextEffects.length > 0 ? nextEffects : undefined,
                      },
                    }))
                  }
                  agents={allAgentsMap}
                  worldNodes={worldNodesMap}
                  factions={factionsList}
                  items={itemsMap}
                  storyNodes={storyNodesList}
                  actionsMap={actionsMap}
                  narratives={narrativesList}
                  quests={quests}
                  customAudioAssets={customAudioAssets}
                  addButtonLabel="Add Refuse Change"
                  emptyText="Optional: trigger consequences, reputation shifts, music, or cinematics when refusing."
                  testIdPrefix="quest-starter-refuse-effects"
                />
              </div>
            </div>
          </div>

          {/* Section 4: Ordered Quest Step Cards */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xs font-bold uppercase tracking-widest text-rpg-gold">
                  4. Ordered Quest Cards ({formData.steps.length} Narrative Steps)
                </h2>
                <p className="text-[11px] text-stone-400">
                  Design each independent Quest Card in sequential order with its NPC/Location target, objective, and custom options.
                </p>
              </div>

              <button
                type="button"
                onClick={handleAddStep}
                className="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-stone-950 font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 shadow"
              >
                <Plus size={14} /> Add Quest Step Card
              </button>
            </div>

            <div className="space-y-3">
              {formData.steps.map((step, stepIdx) => {
                const isExpanded = expandedStepIdx === stepIdx;
                return (
                  <div
                    key={step.id || stepIdx}
                    className="bg-stone-900 border border-stone-800 rounded-2xl overflow-hidden shadow-md"
                  >
                    {/* Step Card Header */}
                    <div
                      onClick={() => setExpandedStepIdx(isExpanded ? -1 : stepIdx)}
                      className="px-4 py-3 bg-stone-900 hover:bg-stone-800/60 cursor-pointer flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="p-1 rounded bg-stone-950 border border-stone-800 text-rpg-gold">
                          {isExpanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                        </span>
                        <img
                          src={assetService.getAvatarUrl(step.icon)}
                          alt={step.title}
                          className="w-9 h-9 rounded-lg object-cover border border-stone-700 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-amber-950 text-rpg-gold border border-amber-800/60">
                              Step {stepIdx + 1}
                            </span>
                            <span
                              className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded border flex items-center gap-1 ${
                                step.interactionType === 'NPC'
                                  ? 'bg-amber-950/60 text-amber-300 border-amber-700/50'
                                  : 'bg-sky-950/60 text-sky-300 border-sky-700/50'
                              }`}
                            >
                              {step.interactionType === 'NPC' ? (
                                <User size={10} />
                              ) : (
                                <MapPin size={10} />
                              )}
                              {step.interactionType}: {step.targetName}
                            </span>
                            <span className="text-[10px] font-mono text-stone-400">
                              ({step.options.length}{' '}
                              {step.options.length === 1 ? 'option' : 'options'})
                            </span>
                          </div>
                          <h3 className="text-sm font-serif font-bold text-white truncate mt-0.5">
                            {step.title}
                          </h3>
                        </div>
                      </div>

                      <div
                        className="flex items-center gap-1 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => handleMoveStep(stepIdx, -1)}
                          disabled={stepIdx === 0}
                          className="p-1.5 rounded-lg bg-stone-950 hover:bg-stone-800 disabled:opacity-30 text-stone-300 border border-stone-800"
                          title="Move Step Up"
                        >
                          <ArrowUp size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveStep(stepIdx, 1)}
                          disabled={stepIdx === formData.steps.length - 1}
                          className="p-1.5 rounded-lg bg-stone-950 hover:bg-stone-800 disabled:opacity-30 text-stone-300 border border-stone-800"
                          title="Move Step Down"
                        >
                          <ArrowDown size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveStep(stepIdx)}
                          className="p-1.5 rounded-lg bg-red-950/50 hover:bg-red-900/70 text-red-300 border border-red-900/50 ml-1"
                          title="Delete Step"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>

                    {/* Step Expanded Body */}
                    {isExpanded && (
                      <div className="p-4 border-t border-stone-800 bg-stone-950/60 space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                          <div className="sm:col-span-2">
                            <label className="block text-[10px] font-bold uppercase text-stone-400 mb-1">
                              Step Card Title
                            </label>
                            <input
                              type="text"
                              value={step.title}
                              onChange={(e) =>
                                handleUpdateStep(stepIdx, { title: e.target.value })
                              }
                              className="w-full bg-stone-900 border border-stone-800 rounded-lg px-2.5 py-1.5 text-xs font-bold text-white"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold uppercase text-stone-400 mb-1">
                              Interaction Type
                            </label>
                            <select
                              value={step.interactionType}
                              onChange={(e) =>
                                handleUpdateStep(stepIdx, {
                                  interactionType: e.target.value as 'NPC' | 'LOCATION',
                                })
                              }
                              className="w-full bg-stone-900 border border-stone-800 rounded-lg px-2.5 py-1.5 text-xs font-bold text-amber-300"
                            >
                              <option value="NPC">NPC</option>
                              <option value="LOCATION">LOCATION</option>
                            </select>
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold uppercase text-stone-400 mb-1">
                              Portrait Artwork
                            </label>
                            <select
                              value={step.icon}
                              onChange={(e) =>
                                handleUpdateStep(stepIdx, { icon: e.target.value })
                              }
                              className="w-full bg-stone-900 border border-stone-800 rounded-lg px-2.5 py-1.5 text-xs text-stone-200"
                            >
                              {PORTRAIT_PRESETS.map((p) => (
                                <option key={p} value={p}>
                                  {p}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                          <div>
                            <label className="block text-[10px] font-bold uppercase text-stone-400 mb-1">
                              Target NPC or Location Name
                            </label>
                            <input
                              type="text"
                              value={step.targetName}
                              onChange={(e) =>
                                handleUpdateStep(stepIdx, { targetName: e.target.value })
                              }
                              className="w-full bg-stone-900 border border-stone-800 rounded-lg px-2.5 py-1.5 text-xs text-white"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold uppercase text-stone-400 mb-1">
                              Linked NPC (for TARGET effects)
                            </label>
                            <select
                              value={step.targetAgentId || ''}
                              onChange={(e) =>
                                handleUpdateStep(stepIdx, {
                                  targetAgentId: e.target.value || undefined,
                                })
                              }
                              className="w-full bg-stone-900 border border-stone-800 rounded-lg px-2.5 py-1.5 text-xs text-stone-200"
                            >
                              <option value="">Auto-match by Target Name</option>
                              {npcList.map((a) => (
                                <option key={a.id} value={a.id}>
                                  {a.name} ({a.role || a.type})
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="sm:col-span-2">
                            <label className="block text-[10px] font-bold uppercase text-rpg-gold mb-1">
                              Clear Step Objective
                            </label>
                            <input
                              type="text"
                              value={step.objective}
                              onChange={(e) =>
                                handleUpdateStep(stepIdx, { objective: e.target.value })
                              }
                              className="w-full bg-stone-900 border border-amber-800/50 rounded-lg px-2.5 py-1.5 text-xs text-amber-100"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[10px] font-bold uppercase text-stone-400 mb-1">
                            Narrative Description
                          </label>
                          <textarea
                            rows={2}
                            value={step.description}
                            onChange={(e) =>
                              handleUpdateStep(stepIdx, { description: e.target.value })
                            }
                            className="w-full bg-stone-900 border border-stone-800 rounded-lg p-2.5 text-xs text-stone-200"
                          />
                        </div>

                        <div>
                          <label className="block text-[10px] font-bold uppercase text-stone-400 mb-1">
                            Step Scene Background
                          </label>
                          <div className="flex items-center gap-2.5">
                            <img
                              src={
                                assetService.resolveStageBackground(
                                  step.backgroundImage || '',
                                  `${step.title} ${step.targetName} ${step.description}`,
                                  customBackgrounds
                                ).imageUrl
                              }
                              alt={step.title}
                              className="w-16 h-10 rounded-lg object-cover border border-stone-700 shrink-0"
                            />
                            <select
                              value={step.backgroundImage || ''}
                              onChange={(e) =>
                                handleUpdateStep(stepIdx, {
                                  backgroundImage: e.target.value || undefined,
                                })
                              }
                              className="flex-1 bg-stone-900 border border-stone-800 rounded-lg px-2.5 py-1.5 text-xs text-stone-200"
                            >
                              <option value="">Auto (Match Step Setting)</option>
                              <optgroup label="Built-In Templates">
                                {BACKGROUND_TEMPLATE_LIST.map((tpl) => (
                                  <option key={tpl.id} value={tpl.token}>
                                    Template: {tpl.name}
                                  </option>
                                ))}
                              </optgroup>
                              {customBackgrounds.length > 0 && (
                                <optgroup label="Custom Uploaded">
                                  {customBackgrounds.map((cb) => (
                                    <option key={cb.id} value={cb.id}>
                                      Custom: {cb.name}
                                    </option>
                                  ))}
                                </optgroup>
                              )}
                            </select>
                          </div>
                        </div>

                        {/* Step Options List */}
                        <div className="pt-2 border-t border-stone-800/80 space-y-2.5">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                              Quest Card Options ({step.options.length} / 4)
                            </span>
                            <button
                              type="button"
                              onClick={() => handleAddStepOption(stepIdx)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-950/50 hover:bg-emerald-900/60 text-emerald-300 border border-emerald-800/60 text-xs font-bold flex items-center gap-1"
                            >
                              <Plus size={12} /> Add Option
                            </button>
                          </div>

                          <div className="space-y-2">
                            {step.options.map((opt, optIdx) => (
                              <div
                                key={opt.id || optIdx}
                                className="p-3 rounded-xl bg-stone-900 border border-stone-800 space-y-2.5"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-stone-950 text-rpg-gold border border-stone-800">
                                    Option #{optIdx + 1}
                                  </span>

                                  <div className="flex items-center gap-3">
                                    <label className="flex items-center gap-1.5 text-[11px] text-purple-300 cursor-pointer">
                                      <input
                                        type="checkbox"
                                        checked={Boolean(opt.isCheck)}
                                        onChange={(e) =>
                                          handleUpdateStepOption(stepIdx, optIdx, {
                                            isCheck: e.target.checked,
                                            checkAttribute: opt.checkAttribute || 'wis',
                                            difficultyClass: opt.difficultyClass || 11,
                                          })
                                        }
                                      />
                                      <Dices size={12} /> Skill Check
                                    </label>

                                    <button
                                      type="button"
                                      onClick={() => handleRemoveStepOption(stepIdx, optIdx)}
                                      className="text-stone-500 hover:text-red-400 text-xs flex items-center gap-1"
                                    >
                                      <Trash2 size={12} /> Remove
                                    </button>
                                  </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                  <div className="sm:col-span-2">
                                    <label className="block text-[9px] font-bold uppercase text-stone-500 mb-0.5">
                                      Choice Button Label
                                    </label>
                                    <input
                                      type="text"
                                      value={opt.label}
                                      onChange={(e) =>
                                        handleUpdateStepOption(stepIdx, optIdx, {
                                          label: e.target.value,
                                        })
                                      }
                                      className="w-full bg-stone-950 border border-stone-800 rounded px-2.5 py-1 text-xs font-bold text-white"
                                    />
                                  </div>

                                  <div>
                                    <label className="block text-[9px] font-bold uppercase text-stone-500 mb-0.5">
                                      Progression Target
                                    </label>
                                    <select
                                      value={String(opt.nextStepIndex ?? 'NEXT')}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        const parsed =
                                          val === 'NEXT' || val === 'COMPLETE'
                                            ? val
                                            : Number(val);
                                        handleUpdateStepOption(stepIdx, optIdx, {
                                          nextStepIndex: parsed,
                                        });
                                      }}
                                      className="w-full bg-stone-950 border border-stone-800 rounded px-2 py-1 text-xs font-mono text-amber-300"
                                    >
                                      <option value="NEXT">Next Step in Order</option>
                                      <option value="COMPLETE">Complete Quest</option>
                                      {formData.steps.map((s, idx) => (
                                        <option key={s.id || idx} value={idx}>
                                          Jump to Step {idx + 1}: {s.title}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                </div>

                                {/* Optional Skill Check Row */}
                                {opt.isCheck && (
                                  <div className="p-2.5 rounded-lg bg-purple-950/20 border border-purple-800/40 space-y-2">
                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                      <div>
                                        <label className="block text-[9px] font-bold uppercase text-purple-300 mb-0.5">
                                          Check Attribute
                                        </label>
                                        <select
                                          value={opt.checkAttribute || 'wis'}
                                          onChange={(e) =>
                                            handleUpdateStepOption(stepIdx, optIdx, {
                                              checkAttribute: e.target.value as Attribute,
                                            })
                                          }
                                          className="w-full bg-stone-950 border border-purple-800/50 rounded px-2 py-1 text-xs uppercase text-purple-200"
                                        >
                                          {ATTRIBUTE_LIST.map((attr) => (
                                            <option key={attr} value={attr}>
                                              {attr.toUpperCase()}
                                            </option>
                                          ))}
                                        </select>
                                      </div>

                                      <div>
                                        <label className="block text-[9px] font-bold uppercase text-purple-300 mb-0.5">
                                          Difficulty Class (DC)
                                        </label>
                                        <input
                                          type="number"
                                          value={opt.difficultyClass || 10}
                                          onChange={(e) =>
                                            handleUpdateStepOption(stepIdx, optIdx, {
                                              difficultyClass: Number(e.target.value) || 10,
                                            })
                                          }
                                          className="w-full bg-stone-950 border border-purple-800/50 rounded px-2 py-1 text-xs text-white"
                                        />
                                      </div>

                                      <div>
                                        <label className="block text-[9px] font-bold uppercase text-purple-300 mb-0.5">
                                          Failure HP Loss
                                        </label>
                                        <input
                                          type="number"
                                          value={opt.failureHpLoss || 0}
                                          onChange={(e) =>
                                            handleUpdateStepOption(stepIdx, optIdx, {
                                              failureHpLoss: Number(e.target.value) || 0,
                                            })
                                          }
                                          className="w-full bg-stone-950 border border-purple-800/50 rounded px-2 py-1 text-xs text-red-300"
                                        />
                                      </div>

                                      <div>
                                        <label className="block text-[9px] font-bold uppercase text-purple-300 mb-0.5">
                                          On Failure Progression
                                        </label>
                                        <select
                                          value={String(opt.failureNextStepIndex ?? 'SAME')}
                                          onChange={(e) => {
                                            const val = e.target.value;
                                            const parsed =
                                              val === 'SAME' || val === 'NEXT' || val === 'COMPLETE'
                                                ? val
                                                : Number(val);
                                            handleUpdateStepOption(stepIdx, optIdx, {
                                              failureNextStepIndex: parsed,
                                            });
                                          }}
                                          className="w-full bg-stone-950 border border-purple-800/50 rounded px-2 py-1 text-xs font-mono text-rose-300"
                                        >
                                          <option value="SAME">Stay on Same Step</option>
                                          <option value="NEXT">Advance to Next Step</option>
                                          <option value="COMPLETE">Complete Quest Anyway</option>
                                          {formData.steps.map((s, idx) => (
                                            <option key={s.id || idx} value={idx}>
                                              Jump to Step {idx + 1}: {s.title}
                                            </option>
                                          ))}
                                        </select>
                                      </div>
                                    </div>

                                    <div>
                                      <label className="block text-[9px] font-bold uppercase text-rose-300/90 mb-0.5">
                                        Failure Chronicle Log
                                      </label>
                                      <input
                                        type="text"
                                        value={opt.failureLog || ''}
                                        onChange={(e) =>
                                          handleUpdateStepOption(stepIdx, optIdx, {
                                            failureLog: e.target.value,
                                          })
                                        }
                                        placeholder="Narrative outcome logged when the skill check fails..."
                                        className="w-full bg-stone-950 border border-rose-900/50 rounded px-2.5 py-1 text-xs text-rose-200"
                                      />
                                    </div>
                                  </div>
                                )}

                                {/* Combat & Rewards Row */}
                                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                                  <div className={opt.isCheck && opt.combatEnemyId ? 'sm:col-span-4' : 'sm:col-span-6'}>
                                    <label className="block text-[9px] font-bold uppercase text-stone-500 mb-0.5 flex items-center gap-1">
                                      <Swords size={10} className="text-red-400" /> Combat Trigger (Optional)
                                    </label>
                                    <select
                                      data-testid={`quest-step-${stepIdx}-opt-${optIdx}-combat`}
                                      value={opt.combatEnemyId || ''}
                                      onChange={(e) =>
                                        handleUpdateStepOption(stepIdx, optIdx, {
                                          combatEnemyId: e.target.value || undefined,
                                        })
                                      }
                                      className="w-full bg-stone-950 border border-stone-800 rounded px-2 py-1 text-xs text-red-300"
                                    >
                                      <option value="">None (Narrative Only)</option>
                                      {monsterList.map((m) => (
                                        <option key={m.id} value={m.id}>
                                          {m.name} ({m.id})
                                        </option>
                                      ))}
                                      {npcList
                                        .filter((a) => a.type !== 'MONSTER')
                                        .map((npc) => (
                                          <option key={npc.id} value={npc.id}>
                                            NPC: {npc.name} ({npc.id})
                                          </option>
                                        ))}
                                    </select>
                                  </div>

                                  {opt.isCheck && opt.combatEnemyId && (
                                    <div className="sm:col-span-4">
                                      <label className="block text-[9px] font-bold uppercase text-red-400/90 mb-0.5">
                                        Trigger Combat On
                                      </label>
                                      <select
                                        value={opt.combatTriggerOn || 'ALWAYS'}
                                        onChange={(e) =>
                                          handleUpdateStepOption(stepIdx, optIdx, {
                                            combatTriggerOn: e.target.value as 'ALWAYS' | 'SUCCESS' | 'FAILURE',
                                          })
                                        }
                                        className="w-full bg-stone-950 border border-red-900/50 rounded px-2 py-1 text-xs text-red-200"
                                      >
                                        <option value="ALWAYS">Always (Pass or Fail)</option>
                                        <option value="FAILURE">Only on Check Failure</option>
                                        <option value="SUCCESS">Only on Check Success</option>
                                      </select>
                                    </div>
                                  )}

                                  <div className={opt.isCheck && opt.combatEnemyId ? 'sm:col-span-2' : 'sm:col-span-3'}>
                                    <label className="block text-[9px] font-bold uppercase text-stone-500 mb-0.5">
                                      Gold Bonus
                                    </label>
                                    <input
                                      type="number"
                                      value={opt.goldDelta || 0}
                                      onChange={(e) =>
                                        handleUpdateStepOption(stepIdx, optIdx, {
                                          goldDelta: Number(e.target.value) || 0,
                                        })
                                      }
                                      className="w-full bg-stone-950 border border-stone-800 rounded px-2 py-1 text-xs text-amber-300"
                                    />
                                  </div>

                                  <div className={opt.isCheck && opt.combatEnemyId ? 'sm:col-span-2' : 'sm:col-span-3'}>
                                    <label className="block text-[9px] font-bold uppercase text-stone-500 mb-0.5">
                                      XP Bonus
                                    </label>
                                    <input
                                      type="number"
                                      value={opt.xpDelta || 0}
                                      onChange={(e) =>
                                        handleUpdateStepOption(stepIdx, optIdx, {
                                          xpDelta: Number(e.target.value) || 0,
                                        })
                                      }
                                      className="w-full bg-stone-950 border border-stone-800 rounded px-2 py-1 text-xs text-emerald-300"
                                    />
                                  </div>
                                </div>

                                <div>
                                  <label className="block text-[9px] font-bold uppercase text-stone-500 mb-0.5">
                                    Outcome Chronicle Log {opt.isCheck ? '(On Success)' : ''}
                                  </label>
                                  <input
                                    type="text"
                                    value={opt.resultLog || ''}
                                    onChange={(e) =>
                                      handleUpdateStepOption(stepIdx, optIdx, {
                                        resultLog: e.target.value,
                                      })
                                    }
                                    placeholder="Narrative outcome logged when this option is chosen..."
                                    className="w-full bg-stone-950 border border-stone-800 rounded px-2.5 py-1 text-xs text-stone-300"
                                  />
                                </div>

                                {/* Universal World & Narrative Changes (On Success / Direct) */}
                                <div className="p-2.5 rounded-lg bg-stone-950/75 border border-emerald-900/40 space-y-2">
                                  <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                                    {opt.isCheck
                                      ? 'On Skill Check Success: Universal World & Narrative Changes'
                                      : 'Universal World & Narrative Changes'}
                                  </div>
                                  <EffectListEditor
                                    effects={opt.effects || []}
                                    onChange={(nextEffects: ActionEffect[]) =>
                                      handleUpdateStepOption(stepIdx, optIdx, {
                                        effects: nextEffects.length > 0 ? nextEffects : undefined,
                                      })
                                    }
                                    agents={allAgentsMap}
                                    worldNodes={worldNodesMap}
                                    factions={factionsList}
                                    items={itemsMap}
                                    storyNodes={storyNodesList}
                                    actionsMap={actionsMap}
                                    narratives={narrativesList}
                                    quests={quests}
                                    customAudioAssets={customAudioAssets}
                                    testIdPrefix={`quest-step-${stepIdx}-opt-${optIdx}-effects`}
                                  />
                                </div>

                                {/* Universal World & Narrative Changes (On Skill Check Failure) */}
                                {opt.isCheck && (
                                  <div className="p-2.5 rounded-lg bg-stone-950/75 border border-rose-900/40 space-y-2">
                                    <div className="text-[10px] font-bold uppercase tracking-wider text-rose-300">
                                      On Skill Check Failure: Universal World &amp; Narrative Changes
                                    </div>
                                    <EffectListEditor
                                      effects={opt.failureEffects || []}
                                      onChange={(nextEffects: ActionEffect[]) =>
                                        handleUpdateStepOption(stepIdx, optIdx, {
                                          failureEffects: nextEffects.length > 0 ? nextEffects : undefined,
                                        })
                                      }
                                      agents={allAgentsMap}
                                      worldNodes={worldNodesMap}
                                      factions={factionsList}
                                      items={itemsMap}
                                      storyNodes={storyNodesList}
                                      actionsMap={actionsMap}
                                      narratives={narrativesList}
                                      quests={quests}
                                      customAudioAssets={customAudioAssets}
                                      addButtonLabel="Add Failure World / Narrative Change"
                                      testIdPrefix={`quest-step-${stepIdx}-opt-${optIdx}-failure-effects`}
                                    />
                                  </div>
                                )}

                                {/* Combat Resolution Outcomes (Victory / Defeat / Flee) */}
                                {opt.combatEnemyId && (
                                  <CombatOutcomesSection
                                    outcome={{
                                      trigger: 'COMBAT',
                                      combatVictoryOutcome: opt.combatVictoryOutcome,
                                      combatDefeatOutcome: opt.combatDefeatOutcome,
                                      combatFleeOutcome: opt.combatFleeOutcome,
                                    }}
                                    onChange={(nextOutcome: ActionOutcome) =>
                                      handleUpdateStepOption(stepIdx, optIdx, {
                                        combatVictoryOutcome: nextOutcome.combatVictoryOutcome,
                                        combatDefeatOutcome: nextOutcome.combatDefeatOutcome,
                                        combatFleeOutcome: nextOutcome.combatFleeOutcome,
                                      })
                                    }
                                    testIdPrefix={`quest-step-${stepIdx}-opt-${optIdx}-combat-outcomes`}
                                    renderEffectList={(branchEffects, onBranchChange, branchTestId) => (
                                      <EffectListEditor
                                        effects={branchEffects}
                                        onChange={onBranchChange}
                                        agents={allAgentsMap}
                                        worldNodes={worldNodesMap}
                                        factions={factionsList}
                                        items={itemsMap}
                                        storyNodes={storyNodesList}
                                        actionsMap={actionsMap}
                                        narratives={narrativesList}
                                        quests={quests}
                                        customAudioAssets={customAudioAssets}
                                        testIdPrefix={branchTestId}
                                      />
                                    )}
                                  />
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section 5: World State & Faction Impact */}
          <div className="bg-stone-900 border border-emerald-800/40 rounded-2xl p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-xs font-bold uppercase tracking-widest text-emerald-400">
                  5. World State, Faction Standing &amp; Realm Chronicle Impact
                </h2>
                <p className="text-[11px] text-stone-400">
                  When this Side Quest completes, apply location mutations, shift faction standings, grant Story Tree flags, and record a Chronicle entry.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const defaultLoc = formData.starterCard.locationId || Object.keys(worldNodesMap)[0] || 'crossroads';
                  const newChange: StoryWorldChange = {
                    kind: 'LOCATION_MUTATION',
                    locationId: defaultLoc,
                    stabilityDelta: 5,
                    summary: `${worldNodesMap[defaultLoc]?.name || defaultLoc} Stability +5%`,
                  };
                  setFormData((prev) => ({
                    ...prev,
                    worldImpact: {
                      ...(prev.worldImpact || {}),
                      worldChanges: [...(prev.worldImpact?.worldChanges || []), newChange],
                    },
                  }));
                }}
                className="px-3 py-1.5 rounded-lg bg-emerald-950/60 hover:bg-emerald-900/70 text-emerald-300 border border-emerald-700/50 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Plus size={13} /> Add Location Mutation
              </button>
            </div>

            {/* Chronicle Headline & Summary */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold uppercase text-stone-400 mb-1">
                  Chronicle Entry Title
                </label>
                <input
                  type="text"
                  value={formData.worldImpact?.chronicleTitle || ''}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      worldImpact: {
                        ...(prev.worldImpact || {}),
                        chronicleTitle: e.target.value,
                      },
                    }))
                  }
                  placeholder={`Side Quest Resolved: ${formData.title}`}
                  className="w-full bg-stone-950 border border-stone-800 rounded-lg px-2.5 py-1.5 text-xs text-white"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-stone-400 mb-1">
                  Story Tree Flags Granted (comma-sep)
                </label>
                <input
                  type="text"
                  value={(formData.worldImpact?.storyFlagsGranted || []).join(', ')}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      worldImpact: {
                        ...(prev.worldImpact || {}),
                        storyFlagsGranted: e.target.value
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean),
                      },
                    }))
                  }
                  placeholder="e.g., tavern_hearth_restored"
                  className="w-full bg-stone-950 border border-stone-800 rounded-lg px-2.5 py-1.5 text-xs font-mono text-emerald-300"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-stone-400 mb-1">
                Chronicle Historical Summary
              </label>
              <input
                type="text"
                value={formData.worldImpact?.chronicleSummary || ''}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    worldImpact: {
                      ...(prev.worldImpact || {}),
                      chronicleSummary: e.target.value,
                    },
                  }))
                }
                placeholder="Describe the lasting mark this quest leaves in the Realm Chronicle..."
                className="w-full bg-stone-950 border border-stone-800 rounded-lg px-2.5 py-1.5 text-xs text-stone-200"
              />
            </div>

            {/* Faction Standing Deltas */}
            <div>
              <label className="block text-[10px] font-bold uppercase text-stone-400 mb-1.5">
                Faction Standing Deltas on Completion
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {factionsList.map((faction) => {
                  const val = formData.worldImpact?.factionDeltas?.[faction.id] ?? 0;
                  return (
                    <div
                      key={faction.id}
                      className="flex items-center justify-between gap-2 p-2 rounded-lg bg-stone-950 border border-stone-800"
                    >
                      <span className="text-xs text-stone-300 truncate">{faction.name}</span>
                      <input
                        type="number"
                        value={val}
                        onChange={(e) => {
                          const nextVal = Number(e.target.value) || 0;
                          setFormData((prev) => {
                            const nextDeltas = { ...(prev.worldImpact?.factionDeltas || {}) };
                            if (nextVal === 0) delete nextDeltas[faction.id];
                            else nextDeltas[faction.id] = nextVal;
                            return {
                              ...prev,
                              worldImpact: {
                                ...(prev.worldImpact || {}),
                                factionDeltas: nextDeltas,
                              },
                            };
                          });
                        }}
                        className="w-16 bg-stone-900 border border-stone-700 rounded px-2 py-0.5 text-xs font-mono text-amber-300 text-right"
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Location Mutations */}
            {(formData.worldImpact?.worldChanges || []).length > 0 && (
              <div className="space-y-2">
                <label className="block text-[10px] font-bold uppercase text-stone-400">
                  Location Stability Mutations
                </label>
                {(formData.worldImpact?.worldChanges || []).map((chg, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center p-2.5 rounded-xl bg-stone-950 border border-stone-800"
                  >
                    <select
                      value={chg.locationId || ''}
                      onChange={(e) => {
                        const locId = e.target.value;
                        setFormData((prev) => ({
                          ...prev,
                          worldImpact: {
                            ...(prev.worldImpact || {}),
                            worldChanges: (prev.worldImpact?.worldChanges || []).map((c, i) =>
                              i === idx ? { ...c, locationId: locId } : c
                            ),
                          },
                        }));
                      }}
                      className="sm:col-span-3 bg-stone-900 border border-stone-700 rounded px-2 py-1 text-xs text-white"
                    >
                      {(Object.values(worldNodesMap) as WorldNode[]).map((n) => (
                        <option key={n.id} value={n.id}>
                          {n.name}
                        </option>
                      ))}
                    </select>

                    <input
                      type="number"
                      value={chg.stabilityDelta ?? 0}
                      onChange={(e) => {
                        const val = Number(e.target.value) || 0;
                        setFormData((prev) => ({
                          ...prev,
                          worldImpact: {
                            ...(prev.worldImpact || {}),
                            worldChanges: (prev.worldImpact?.worldChanges || []).map((c, i) =>
                              i === idx ? { ...c, stabilityDelta: val } : c
                            ),
                          },
                        }));
                      }}
                      placeholder="Stab Δ"
                      title="Stability Delta"
                      className="sm:col-span-3 bg-stone-900 border border-stone-700 rounded px-2 py-1 text-xs font-mono text-emerald-300"
                    />

                    <input
                      type="text"
                      value={chg.summary}
                      onChange={(e) => {
                        const summary = e.target.value;
                        setFormData((prev) => ({
                          ...prev,
                          worldImpact: {
                            ...(prev.worldImpact || {}),
                            worldChanges: (prev.worldImpact?.worldChanges || []).map((c, i) =>
                              i === idx ? { ...c, summary } : c
                            ),
                          },
                        }));
                      }}
                      placeholder="Summary text"
                      className="sm:col-span-4 bg-stone-900 border border-stone-700 rounded px-2 py-1 text-xs text-stone-200"
                    />

                    <button
                      type="button"
                      onClick={() =>
                        setFormData((prev) => ({
                          ...prev,
                          worldImpact: {
                            ...(prev.worldImpact || {}),
                            worldChanges: (prev.worldImpact?.worldChanges || []).filter(
                              (_, i) => i !== idx
                            ),
                          },
                        }))
                      }
                      className="sm:col-span-1 p-1 text-stone-500 hover:text-rose-400 justify-self-end cursor-pointer"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
