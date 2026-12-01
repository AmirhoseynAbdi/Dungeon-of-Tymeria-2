import React, { useState, useEffect } from 'react';
import {
  EventDefinition,
  EventOption,
  EventOptionVariant,
  ActionDefinition,
  ActionEffect,
  ActionOutcome,
  Agent,
  Attribute,
  CardSwipeSlot,
  CustomAudioAsset,
  FactionDefinition,
  ItemDefinition,
  NarrativeScene,
  QuestDefinition,
  SkillCheckAltMode,
  StoryTreeNode,
  WorldNode,
} from '../../types';
import { StatStepper } from './shared/StatStepper';
import { ConditionListEditor, EffectListEditor } from './shared/VariableRuleBuilder';
import { CombatOutcomesSection } from './shared/UniversalEffectEditors';
import {
  Save,
  ArrowLeft,
  Book,
  Plus,
  Trash2,
  ShieldAlert,
  Zap,
  CheckCircle2,
  GitBranch,
  ChevronDown,
  ChevronRight,
  Sliders,
  Dices,
} from 'lucide-react';
import { modService } from '../../services/modService';
import { hasConfiguredOutcome } from '../../services/actionService';
import { useGame } from '../../context/GameContext';

interface EventEditorProps {
  onBack: () => void;
  initialSelectedId?: string | null;
}

const SWIPE_DIRECTION_BADGES = [
  { label: 'Left ←', color: 'text-emerald-400 border-emerald-800/60 bg-emerald-950/40' },
  { label: 'Right →', color: 'text-rose-400 border-rose-800/60 bg-rose-950/40' },
  { label: 'Up ↑', color: 'text-sky-400 border-sky-800/60 bg-sky-950/40' },
  { label: 'Down ↓', color: 'text-amber-400 border-amber-800/60 bg-amber-950/40' },
];

export const EventEditor: React.FC<EventEditorProps> = ({ onBack, initialSelectedId }) => {
  const { actions } = useGame();
  const [events, setEvents] = useState<EventDefinition[]>([]);
  const [actionTemplates, setActionTemplates] = useState<Record<string, ActionDefinition>>({});
  const [agentsMap, setAgentsMap] = useState<Record<string, Agent>>({});
  const [worldNodesMap, setWorldNodesMap] = useState<Record<string, WorldNode>>({});
  const [factionsList, setFactionsList] = useState<FactionDefinition[]>([]);
  const [itemsMap, setItemsMap] = useState<Record<string, ItemDefinition>>({});
  const [storyNodesList, setStoryNodesList] = useState<StoryTreeNode[]>([]);
  const [narrativesList, setNarrativesList] = useState<NarrativeScene[]>([]);
  const [questsList, setQuestsList] = useState<QuestDefinition[]>([]);
  const [customAudioList, setCustomAudioList] = useState<CustomAudioAsset[]>([]);
  const [deletedIds, setDeletedIds] = useState<string[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [expandedOptionPanel, setExpandedOptionPanel] = useState<Record<string, 'conditions' | 'effects' | 'check' | 'variants' | null>>({});
  const [optionCheckTab, setOptionCheckTab] = useState<Record<string, 'success' | 'successAlt' | 'failure' | 'failureAlt'>>({});

  const showToast = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => {
      setStatusMsg((prev) => (prev === msg ? null : prev));
    }, 3000);
  };

  useEffect(() => {
    const mods = modService.loadMods();
    const loadedEvents = modService.getMergedEvents(mods);
    const loadedActions = modService.getMergedActions(mods);
    setEvents(loadedEvents);
    setActionTemplates(loadedActions);
    setAgentsMap(modService.getAllAgentsAndMobs(mods));
    setWorldNodesMap(modService.getMergedWorldNodes(mods));
    setFactionsList(modService.getMergedFactions(mods));
    setItemsMap(modService.getMergedItems(mods));
    setStoryNodesList(modService.getMergedStoryNodes(mods));
    setNarrativesList(modService.getMergedNarratives(mods));
    setQuestsList(modService.getMergedQuests(mods));
    setCustomAudioList(modService.getCustomAudioAssets(mods));

    if (initialSelectedId === '__NEW__') {
      const id = `evt_${Date.now()}`;
      const newEvent: EventDefinition = {
        id,
        priority: 25,
        title: 'New Card Encounter',
        description: '{{target.name}} stands before you at {{location.name}}.',
        conditions: [{ type: 'AGENT_TYPE', value: 'NPC' }],
        options: [
          {
            id: `opt_left_${Date.now()}`,
            label: 'Speak with them',
            action: {
              id: 'act_villager_chat',
              success: {
                log: 'You share a warm greeting.',
                effects: [{ target: 'TARGET', field: 'variables.relation', op: 'ADD', value: 10 }],
                trigger: 'CLOSE',
              },
            },
          },
          {
            id: `opt_right_${Date.now()}`,
            label: 'Move Along',
            action: { id: 'act_leave', success: { log: 'You step past.', trigger: 'CLOSE' } },
          },
        ],
      };
      setEvents([newEvent, ...loadedEvents]);
      setSelectedId(id);
    } else if (initialSelectedId && loadedEvents.some((e) => e.id === initialSelectedId)) {
      setSelectedId(initialSelectedId);
    } else if (loadedEvents.length > 0) {
      setSelectedId(loadedEvents[0].id);
    }
  }, [initialSelectedId]);

  const handleSave = () => {
    modService.saveAllEvents(events, deletedIds);
    actions.reloadMods();
    showToast('Saved all card events, variable rules & option variants!');
  };

  const createNew = () => {
    const id = `evt_${Date.now()}`;
    const newEvent: EventDefinition = {
      id,
      priority: 20,
      title: 'New Card Event',
      description: '{{target.name}} greets you along the road.',
      conditions: [],
      options: [
        {
          id: `opt_${Date.now()}_1`,
          label: 'Accept / Engage',
          action: {
            id: 'act_custom_engage',
            success: {
              log: 'You engage warmly.',
              effects: [{ target: 'TARGET', field: 'variables.relation', op: 'ADD', value: 10 }],
              trigger: 'CLOSE',
            },
          },
        },
        {
          id: `opt_${Date.now()}_2`,
          label: 'Step Aside',
          action: { id: 'act_leave', success: { log: 'You move on.', trigger: 'CLOSE' } },
        },
      ],
    };
    setEvents((prev) => [newEvent, ...prev]);
    setSelectedId(id);
    showToast('Created new event — configure conditions, variable effects, and threshold variants.');
  };

  const deleteEvent = (id: string) => {
    const target = events.find((e) => e.id === id);
    const nextEvents = events.filter((e) => e.id !== id);
    const nextDeleted = [...deletedIds, id];
    setEvents(nextEvents);
    setDeletedIds(nextDeleted);
    modService.deleteEvent(id);
    actions.reloadMods();
    if (selectedId === id) {
      setSelectedId(nextEvents[0]?.id || null);
    }
    showToast(`Removed event "${target?.title || id}"`);
  };

  const updateSelected = (updates: Partial<EventDefinition>) => {
    if (!selectedId) return;
    setEvents((prev) => prev.map((e) => (e.id === selectedId ? { ...e, ...updates } : e)));
  };

  const selectedEvent = events.find((e) => e.id === selectedId);

  const addOption = () => {
    if (!selectedEvent) return;
    const newOpt: EventOption = {
      id: `opt_${Date.now()}`,
      label: 'New Card Option',
      action: {
        id: 'act_custom_opt',
        success: {
          log: 'You take action.',
          effects: [{ target: 'TARGET', field: 'variables.relation', op: 'ADD', value: 5 }],
          trigger: 'CLOSE',
        },
      },
    };
    updateSelected({ options: [...selectedEvent.options, newOpt] });
  };

  const removeOption = (idx: number) => {
    if (!selectedEvent) return;
    if (selectedEvent.options.length <= 2) {
      showToast('Each card requires at least 2 directional swipe options.');
      return;
    }
    const newOpts = [...selectedEvent.options];
    newOpts.splice(idx, 1);
    updateSelected({ options: newOpts });
  };

  const updateOption = (idx: number, updates: Partial<EventOption>) => {
    if (!selectedEvent) return;
    const newOpts = [...selectedEvent.options];
    newOpts[idx] = { ...newOpts[idx], ...updates };
    updateSelected({ options: newOpts });
  };

  const updateOptionAction = (
    idx: number,
    fields: { id?: string; trigger?: string; log?: string; effects?: ActionEffect[] }
  ) => {
    if (!selectedEvent) return;
    const newOpts = [...selectedEvent.options];
    const currentAction = newOpts[idx].action || { id: 'act_leave', success: {} };
    const template = fields.id ? actionTemplates[fields.id] : actionTemplates[currentAction.id];
    let nextSuccess = { ...(currentAction.success || {}) };

    if (fields.id !== undefined && template) {
      nextSuccess = {
        ...(template.success || {}),
        ...nextSuccess,
      };
    }
    if (fields.trigger !== undefined) {
      nextSuccess.trigger = (fields.trigger || undefined) as any;
    }
    if (fields.log !== undefined) {
      nextSuccess.log = fields.log;
    }
    if (fields.effects !== undefined) {
      nextSuccess.effects = fields.effects;
    }

    newOpts[idx] = {
      ...newOpts[idx],
      action: {
        ...currentAction,
        ...(fields.id !== undefined ? { id: fields.id } : {}),
        success: nextSuccess,
      },
    };
    updateSelected({ options: newOpts });
  };

  const updateOptionActionPatch = (idx: number, patch: Partial<ActionDefinition>) => {
    if (!selectedEvent) return;
    const newOpts = [...selectedEvent.options];
    const currentAction = newOpts[idx].action || { id: 'act_custom', success: {} };
    newOpts[idx] = {
      ...newOpts[idx],
      action: {
        ...currentAction,
        ...patch,
      },
    };
    updateSelected({ options: newOpts });
  };

  const updateOptionOutcomeBranch = (
    idx: number,
    branch: 'success' | 'successAlt' | 'failure' | 'failureAlt',
    nextOutcome: ActionOutcome | undefined
  ) => {
    if (!selectedEvent) return;
    const newOpts = [...selectedEvent.options];
    const currentAction = newOpts[idx].action || { id: 'act_custom', success: {} };
    newOpts[idx] = {
      ...newOpts[idx],
      action: {
        ...currentAction,
        [branch]: nextOutcome,
      },
    };
    updateSelected({ options: newOpts });
  };

  const addOptionVariant = (optIdx: number) => {
    if (!selectedEvent) return;
    const opt = selectedEvent.options[optIdx];
    const existing = opt.variants || [];
    const newVariant: EventOptionVariant = {
      id: `${opt.id}_var_${Date.now()}`,
      label: `${opt.label} (Trusted)`,
      priority: 20 + existing.length * 10,
      conditions: [{ type: 'NPC_VAR', key: 'relation', op: '>=', value: 25 }],
      action: {
        id: `act_var_${Date.now()}`,
        success: {
          log: 'Your standing unlocks a better outcome!',
          effects: [{ target: 'PLAYER', field: 'gold', op: 'ADD', value: 25 }],
          trigger: 'CLOSE',
        },
      },
    };
    updateOption(optIdx, { variants: [...existing, newVariant] });
    setExpandedOptionPanel((prev) => ({ ...prev, [opt.id || String(optIdx)]: 'variants' }));
  };

  const updateOptionVariant = (
    optIdx: number,
    varIdx: number,
    patch: Partial<EventOptionVariant>
  ) => {
    if (!selectedEvent) return;
    const opt = selectedEvent.options[optIdx];
    const nextVariants = [...(opt.variants || [])];
    nextVariants[varIdx] = { ...nextVariants[varIdx], ...patch };
    updateOption(optIdx, { variants: nextVariants });
  };

  const removeOptionVariant = (optIdx: number, varIdx: number) => {
    if (!selectedEvent) return;
    const opt = selectedEvent.options[optIdx];
    const nextVariants = [...(opt.variants || [])];
    nextVariants.splice(varIdx, 1);
    updateOption(optIdx, { variants: nextVariants });
  };

  const togglePanel = (optKey: string, panel: 'conditions' | 'effects' | 'check' | 'variants') => {
    setExpandedOptionPanel((prev) => ({
      ...prev,
      [optKey]: prev[optKey] === panel ? null : panel,
    }));
  };

  return (
    <div className="flex flex-col h-full bg-stone-950 text-stone-200 overflow-hidden">
      {/* Header */}
      <div className="p-3 md:p-4 border-b border-stone-800 bg-stone-900 flex flex-wrap justify-between items-center gap-2 shadow-lg z-10 shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 text-stone-400 hover:text-white bg-stone-800 px-3 py-1.5 rounded-lg border border-stone-700 text-xs font-bold uppercase transition-colors cursor-pointer"
          >
            <ArrowLeft size={16} /> Back
          </button>
          <h2 className="text-base md:text-lg font-serif font-bold text-rpg-gold tracking-widest uppercase flex items-center gap-2">
            <Book size={18} /> Card Events &amp; Dynamic Options
          </h2>
        </div>

        <div className="flex items-center gap-2">
          {statusMsg && (
            <div className="flex items-center gap-1.5 bg-emerald-950/90 border border-emerald-700 text-emerald-300 px-3 py-1.5 rounded-lg text-xs font-medium">
              <CheckCircle2 size={14} />
              <span>{statusMsg}</span>
            </div>
          )}
          <button
            type="button"
            onClick={createNew}
            className="bg-stone-800 hover:bg-stone-700 text-amber-400 border border-amber-700/50 px-3 py-1.5 rounded-lg flex items-center gap-1.5 font-bold text-xs uppercase tracking-wider cursor-pointer"
          >
            <Plus size={15} /> New Event
          </button>
          {selectedEvent && (
            <button
              type="button"
              onClick={() => deleteEvent(selectedEvent.id)}
              className="bg-red-950/70 hover:bg-red-900 text-red-300 border border-red-800/70 px-3 py-1.5 rounded-lg flex items-center gap-1.5 font-bold text-xs uppercase tracking-wider cursor-pointer"
            >
              <Trash2 size={15} /> Remove Event
            </button>
          )}
          <button
            type="button"
            data-testid="event-editor-save-btn"
            onClick={handleSave}
            className="bg-emerald-700 hover:bg-emerald-600 text-white px-4 py-1.5 rounded-lg flex items-center gap-1.5 font-bold text-xs uppercase tracking-wider shadow-lg transition-all cursor-pointer"
          >
            <Save size={15} /> Save All
          </button>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {/* LEFT: LIST OF EXISTING EVENTS */}
        <div className="flex flex-col overflow-y-auto shrink-0 bg-stone-900 border-r border-stone-800 w-60 md:w-72">
          <div className="p-3 border-b border-stone-800 bg-stone-900 sticky top-0 z-10 flex gap-2">
            <input
              className="bg-stone-950 border border-stone-800 rounded-lg px-2.5 py-1.5 text-xs text-white w-full outline-none focus:border-rpg-gold"
              placeholder="Search events..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            <button
              type="button"
              onClick={createNew}
              className="bg-stone-800 hover:bg-stone-700 border border-stone-700 rounded-lg px-2.5 text-rpg-gold hover:text-white cursor-pointer"
              title="Add New Event"
            >
              <Plus size={16} />
            </button>
          </div>
          <div className="p-2 space-y-1">
            {events
              .filter(
                (e) =>
                  e.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                  e.id.toLowerCase().includes(searchTerm.toLowerCase())
              )
              .sort((a, b) => b.priority - a.priority)
              .map((evt) => {
                const variantCount = evt.options.reduce(
                  (acc, o) => acc + (o.variants?.length || 0),
                  0
                );
                return (
                  <div
                    key={evt.id}
                    className={`group flex items-center justify-between p-2.5 rounded-lg cursor-pointer transition-all border ${
                      selectedId === evt.id
                        ? 'bg-stone-800 border-rpg-gold/60 text-white shadow'
                        : 'border-transparent text-stone-400 hover:bg-stone-800/50 hover:text-stone-200'
                    }`}
                    onClick={() => setSelectedId(evt.id)}
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-xs truncate">{evt.title}</div>
                      <div className="text-[10px] text-stone-500 font-mono flex items-center gap-1.5 flex-wrap">
                        <span>Prio {evt.priority}</span>
                        <span>•</span>
                        <span>{evt.options.length} opts</span>
                        {variantCount > 0 && (
                          <span className="text-amber-400">• {variantCount} variants</span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteEvent(evt.id);
                      }}
                      className="opacity-70 group-hover:opacity-100 p-1 text-stone-500 hover:text-red-400 cursor-pointer"
                      title="Remove event"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                );
              })}
          </div>
        </div>

        {/* RIGHT: EDITOR */}
        <div className="flex-1 bg-stone-950 flex flex-col overflow-hidden relative">
          {selectedEvent ? (
            <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6 pb-24">
              {/* BASICS */}
              <div className="bg-stone-900/60 p-4 md:p-5 rounded-xl border border-stone-800">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                  <div>
                    <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">
                      Event ID
                    </label>
                    <input
                      value={selectedEvent.id}
                      onChange={(e) => updateSelected({ id: e.target.value })}
                      className="w-full bg-stone-950 border border-stone-800 rounded p-2 text-xs font-mono text-stone-300"
                    />
                  </div>
                  <div>
                    <StatStepper
                      label="Priority (Higher matches first)"
                      value={selectedEvent.priority}
                      onChange={(v) => updateSelected({ priority: v })}
                      min={0}
                      max={1000}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">
                    Encounter Title
                  </label>
                  <input
                    value={selectedEvent.title}
                    onChange={(e) => updateSelected({ title: e.target.value })}
                    className="w-full bg-stone-950 border border-stone-700 rounded p-2.5 text-sm font-bold text-white focus:border-rpg-gold outline-none"
                  />
                </div>
                <div className="mt-4">
                  <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">
                    Card Description (supports {'{{target.name}}'}, {'{{target.variables.relation}}'}, {'{{location.name}}'}, {'{{world.turnCount}}'})
                  </label>
                  <textarea
                    value={selectedEvent.description}
                    onChange={(e) => updateSelected({ description: e.target.value })}
                    className="w-full bg-stone-950 border border-stone-700 rounded p-2.5 text-sm text-stone-300 h-20 resize-none focus:border-rpg-gold outline-none"
                  />
                </div>
              </div>

              {/* EVENT TRIGGER CONDITIONS */}
              <div className="bg-stone-900/60 p-4 rounded-xl border border-stone-800 space-y-3">
                <div className="flex items-center gap-2">
                  <ShieldAlert size={16} className="text-rpg-gold" />
                  <div>
                    <h3 className="text-xs font-bold text-stone-200 uppercase">
                      Event Trigger Conditions
                    </h3>
                    <p className="text-[11px] text-stone-400">
                      This event activates when all conditions below match (e.g. NPC Role, NPC Relation threshold, Faction Standing, or World Variable).
                    </p>
                  </div>
                </div>
                <ConditionListEditor
                  conditions={selectedEvent.conditions}
                  onChange={(next) => updateSelected({ conditions: next })}
                  factions={factionsList}
                  emptyText="No conditions — acts as fallback if higher-priority events do not match."
                  testIdPrefix="event-trigger-conditions"
                />
              </div>

              {/* CARD SWIPE OPTIONS & VARIABLE VARIANTS */}
              <div className="bg-stone-900/60 p-4 rounded-xl border border-stone-800 space-y-4">
                <div className="flex flex-wrap justify-between items-center gap-2">
                  <div>
                    <h3 className="text-xs font-bold text-stone-200 uppercase flex items-center gap-2">
                      <Zap size={16} className="text-rpg-gold" /> Card Options ({selectedEvent.options.length})
                    </h3>
                    <p className="text-[11px] text-stone-400 mt-0.5">
                      Up to 4 matching options appear on the card (Left ←, Right →, Up ↑, Down ↓). Use <strong className="text-amber-300">Variable Changes</strong> to mutate any game variable and <strong className="text-sky-300">Threshold Variants</strong> to morph options as variables change!
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="event-add-option-btn"
                    onClick={addOption}
                    className="text-xs font-bold text-emerald-400 hover:text-emerald-300 flex items-center gap-1 bg-emerald-950/50 border border-emerald-800/60 px-3 py-1.5 rounded-lg cursor-pointer"
                  >
                    <Plus size={13} /> Add Card Option
                  </button>
                </div>

                <div className="space-y-4">
                  {selectedEvent.options.map((opt, idx) => {
                    const optKey = opt.id || String(idx);
                    const badge = SWIPE_DIRECTION_BADGES[idx] || {
                      label: `Candidate #${idx + 1}`,
                      color: 'text-stone-400 border-stone-700 bg-stone-900',
                    };
                    const template = actionTemplates[opt.action?.id];
                    const resolvedTrigger =
                      opt.action?.success?.trigger ?? template?.success?.trigger ?? '';
                    const resolvedLog =
                      opt.action?.success?.log ?? template?.success?.log ?? '';
                    const resolvedEffects: ActionEffect[] =
                      opt.action?.success?.effects !== undefined
                        ? opt.action.success.effects
                        : template?.success?.effects || [];
                    const condCount = opt.reqCondition?.length || 0;
                    const variantCount = opt.variants?.length || 0;
                    const activePanel = expandedOptionPanel[optKey] || null;

                    return (
                      <div
                        key={optKey}
                        data-testid={`event-option-card-${idx}`}
                        className="bg-stone-950 p-4 rounded-xl border border-stone-800 flex flex-col gap-3"
                      >
                        {/* Option Header */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${badge.color}`}
                            >
                              {opt.slot ? `Slot: ${opt.slot}` : badge.label}
                            </span>
                            <select
                              aria-label="Swipe slot preference"
                              value={opt.slot || ''}
                              onChange={(e) =>
                                updateOption(idx, {
                                  slot: (e.target.value || undefined) as CardSwipeSlot | undefined,
                                })
                              }
                              className="bg-stone-900 text-[10px] font-mono text-stone-300 border border-stone-700 rounded px-1.5 py-0.5"
                            >
                              <option value="">Slot: Auto</option>
                              <option value="LEFT">Slot: Left ←</option>
                              <option value="RIGHT">Slot: Right →</option>
                              <option value="UP">Slot: Up ↑</option>
                              <option value="DOWN">Slot: Down ↓</option>
                            </select>
                            <label className="flex items-center gap-1 text-[10px] font-mono text-stone-400">
                              Prio
                              <input
                                type="number"
                                value={opt.priority ?? 0}
                                onChange={(e) =>
                                  updateOption(idx, {
                                    priority: parseInt(e.target.value, 10) || 0,
                                  })
                                }
                                className="w-12 bg-stone-900 border border-stone-700 rounded px-1 py-0.5 text-[10px] text-center text-white"
                              />
                            </label>
                          </div>

                          <button
                            type="button"
                            onClick={() => removeOption(idx)}
                            className="text-stone-500 hover:text-red-400 text-xs flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 size={13} /> Remove
                          </button>
                        </div>

                        {/* Core Option Fields */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                          <div>
                            <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">
                              Swipe Label
                            </label>
                            <input
                              value={opt.label}
                              onChange={(e) => updateOption(idx, { label: e.target.value })}
                              className="w-full bg-stone-900 text-xs font-bold text-white border border-stone-700 rounded px-2.5 py-1.5"
                              placeholder="e.g. Offer Help"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">
                              Base Action Template
                            </label>
                            <select
                              value={opt.action?.id || ''}
                              onChange={(e) => updateOptionAction(idx, { id: e.target.value })}
                              className="w-full bg-stone-900 text-xs text-amber-300 font-mono border border-stone-700 rounded px-2.5 py-1.5"
                            >
                              {!actionTemplates[opt.action?.id] && (
                                <option value={opt.action?.id}>{opt.action?.id}</option>
                              )}
                              {Object.keys(actionTemplates).map((actId) => (
                                <option key={actId} value={actId}>
                                  {actId}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">
                              Outcome Trigger
                            </label>
                            <select
                              value={resolvedTrigger}
                              onChange={(e) => updateOptionAction(idx, { trigger: e.target.value })}
                              className="w-full bg-stone-900 text-xs text-blue-300 font-bold border border-stone-700 rounded px-2.5 py-1.5"
                            >
                              <option value="">None (Effects Only)</option>
                              <option value="CLOSE">Close Card / Continue</option>
                              <option value="COMBAT">Start Combat</option>
                              <option value="TRADE">Open Trade</option>
                              <option value="ALCHEMY">Open Alchemy</option>
                              <option value="MAP">Open World Map</option>
                            </select>
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">
                              Outcome Log Text
                            </label>
                            <input
                              value={resolvedLog}
                              onChange={(e) => updateOptionAction(idx, { log: e.target.value })}
                              className="w-full bg-stone-900 text-xs text-stone-300 border border-stone-700 rounded px-2.5 py-1.5"
                              placeholder="e.g. They smile warmly (+15 Relation)"
                            />
                          </div>
                        </div>

                        {/* Expandable Rule Tabs */}
                        {(() => {
                          const template = actionTemplates[opt.action?.id];
                          const mergedCheck = opt.action?.isCheck ?? template?.isCheck ?? false;
                          const mergedAttr = (opt.action?.checkAttribute || template?.checkAttribute || 'str').toUpperCase();
                          const mergedDc = opt.action?.difficultyClass ?? template?.difficultyClass ?? 12;
                          const sCount = hasConfiguredOutcome(opt.action?.successAlt ?? template?.successAlt) ? 2 : 1;
                          const fCount = hasConfiguredOutcome(opt.action?.failureAlt ?? template?.failureAlt) ? 2 : 1;

                          return (
                            <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-stone-800/80">
                              <button
                                type="button"
                                data-testid={`opt-${idx}-toggle-conditions`}
                                onClick={() => togglePanel(optKey, 'conditions')}
                                className={`text-[11px] font-semibold px-2.5 py-1 rounded-md border flex items-center gap-1.5 cursor-pointer transition-colors ${
                                  activePanel === 'conditions'
                                    ? 'bg-emerald-950/70 border-emerald-600 text-emerald-200'
                                    : 'bg-stone-900 border-stone-800 text-stone-300 hover:border-stone-600'
                                }`}
                              >
                                {activePanel === 'conditions' ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                                When Shown ({condCount})
                              </button>

                              <button
                                type="button"
                                data-testid={`opt-${idx}-toggle-effects`}
                                onClick={() => togglePanel(optKey, 'effects')}
                                className={`text-[11px] font-semibold px-2.5 py-1 rounded-md border flex items-center gap-1.5 cursor-pointer transition-colors ${
                                  activePanel === 'effects'
                                    ? 'bg-amber-950/70 border-amber-600 text-amber-200'
                                    : 'bg-stone-900 border-stone-800 text-stone-300 hover:border-stone-600'
                                }`}
                              >
                                <Sliders size={12} />
                                Variable Changes ({resolvedEffects.length})
                              </button>

                              <button
                                type="button"
                                data-testid={`opt-${idx}-toggle-check`}
                                onClick={() => togglePanel(optKey, 'check')}
                                className={`text-[11px] font-semibold px-2.5 py-1 rounded-md border flex items-center gap-1.5 cursor-pointer transition-colors ${
                                  activePanel === 'check'
                                    ? 'bg-rose-950/75 border-rose-500 text-rose-200'
                                    : mergedCheck
                                      ? 'bg-stone-900 border-amber-700/60 text-amber-200 hover:border-amber-500'
                                      : 'bg-stone-900 border-stone-800 text-stone-300 hover:border-stone-600'
                                }`}
                              >
                                <Dices size={12} />
                                {mergedCheck
                                  ? `Skill Check (${mergedAttr} DC ${mergedDc} · ${sCount}S/${fCount}F)`
                                  : 'Skill Check & Dual Outcomes'}
                              </button>

                              <button
                                type="button"
                                data-testid={`opt-${idx}-toggle-variants`}
                                onClick={() => togglePanel(optKey, 'variants')}
                                className={`text-[11px] font-semibold px-2.5 py-1 rounded-md border flex items-center gap-1.5 cursor-pointer transition-colors ${
                                  activePanel === 'variants'
                                    ? 'bg-sky-950/70 border-sky-600 text-sky-200'
                                    : 'bg-stone-900 border-stone-800 text-stone-300 hover:border-stone-600'
                                }`}
                              >
                                <GitBranch size={12} />
                                Threshold Variants ({variantCount})
                              </button>
                            </div>
                          );
                        })()}

                        {/* PANEL 1: OPTION SHOW CONDITIONS */}
                        {activePanel === 'conditions' && (
                          <div className="bg-stone-900/60 border border-emerald-900/50 rounded-lg p-3">
                            <ConditionListEditor
                              conditions={opt.reqCondition || []}
                              onChange={(next) => updateOption(idx, { reqCondition: next })}
                              factions={factionsList}
                              compact
                              emptyText="Always eligible — add conditions to gate this option by NPC relation, trust, gold, faction, or world variables."
                              testIdPrefix={`opt-${idx}-conditions`}
                            />
                          </div>
                        )}

                        {/* PANEL 2: DIRECT VARIABLE EFFECTS */}
                        {activePanel === 'effects' && (() => {
                          const tmpl = actionTemplates[opt.action?.id];
                          const mergedSuccess: ActionOutcome = {
                            ...(tmpl?.success || {}),
                            ...(opt.action?.success || {}),
                            effects: resolvedEffects,
                          };
                          return (
                            <div className="bg-stone-900/60 border border-amber-900/50 rounded-lg p-3 space-y-3">
                              <EffectListEditor
                                effects={resolvedEffects}
                                onChange={(next) => updateOptionAction(idx, { effects: next })}
                                agents={agentsMap}
                                worldNodes={worldNodesMap}
                                factions={factionsList}
                                items={itemsMap}
                                storyNodes={storyNodesList}
                                actionsMap={actionTemplates}
                                narratives={narrativesList}
                                quests={questsList}
                                customAudioAssets={customAudioList}
                                testIdPrefix={`opt-${idx}-effects`}
                              />
                              <CombatOutcomesSection
                                outcome={mergedSuccess}
                                onChange={(nextOutcome) => updateOptionOutcomeBranch(idx, 'success', nextOutcome)}
                                testIdPrefix={`opt-${idx}-direct-combat`}
                                renderEffectList={(effs, onEffsChange, prefix) => (
                                  <EffectListEditor
                                    effects={effs}
                                    onChange={onEffsChange}
                                    agents={agentsMap}
                                    worldNodes={worldNodesMap}
                                    factions={factionsList}
                                    items={itemsMap}
                                    storyNodes={storyNodesList}
                                    actionsMap={actionTemplates}
                                    narratives={narrativesList}
                                    quests={questsList}
                                    customAudioAssets={customAudioList}
                                    addButtonLabel="Add Post-Combat Effect"
                                    testIdPrefix={prefix}
                                  />
                                )}
                              />
                            </div>
                          );
                        })()}

                        {/* PANEL 2B: SKILL CHECK & DUAL OUTCOMES */}
                        {activePanel === 'check' && (() => {
                          const tmpl = actionTemplates[opt.action?.id];
                          const isCheck = opt.action?.isCheck ?? tmpl?.isCheck ?? false;
                          const checkAttr = (opt.action?.checkAttribute || tmpl?.checkAttribute || 'str') as Attribute;
                          const dc = opt.action?.difficultyClass ?? tmpl?.difficultyClass ?? 12;
                          const activeBranch = optionCheckTab[optKey] || 'failure';

                          const mergedOutcome = (b: 'success' | 'successAlt' | 'failure' | 'failureAlt'): ActionOutcome | undefined => {
                            const local = opt.action?.[b];
                            const base = tmpl?.[b];
                            if (!local && !base) return undefined;
                            return { ...(base || {}), ...(local || {}), effects: local?.effects ?? base?.effects };
                          };

                          const currentBranchOutcome = mergedOutcome(activeBranch);
                          const isAltBranch = activeBranch === 'successAlt' || activeBranch === 'failureAlt';
                          const altEnabled = hasConfiguredOutcome(currentBranchOutcome);

                          const altModeField = activeBranch === 'successAlt' ? 'successAltMode' : 'failureAltMode';
                          const altMarginField = activeBranch === 'successAlt' ? 'successAltMargin' : 'failureAltMargin';
                          const altChanceField = activeBranch === 'successAlt' ? 'successAltChance' : 'failureAltChance';
                          const altMode: SkillCheckAltMode =
                            (opt.action?.[altModeField] || tmpl?.[altModeField] || 'BY_MARGIN') as SkillCheckAltMode;
                          const altMargin = opt.action?.[altMarginField] ?? tmpl?.[altMarginField] ?? 4;
                          const altChance = opt.action?.[altChanceField] ?? tmpl?.[altChanceField] ?? 50;

                          return (
                            <div
                              data-testid={`opt-${idx}-check-panel`}
                              className="bg-stone-900/70 border border-rose-900/50 rounded-lg p-3 space-y-3"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-800 pb-2.5">
                                <label className="flex items-center gap-2 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    data-testid={`opt-${idx}-isCheck`}
                                    checked={isCheck}
                                    onChange={(e) =>
                                      updateOptionActionPatch(idx, {
                                        isCheck: e.target.checked,
                                        checkAttribute: checkAttr,
                                        difficultyClass: dc,
                                      })
                                    }
                                    className="w-4 h-4 rounded bg-stone-950 border-stone-600"
                                  />
                                  <span className="text-xs font-bold uppercase text-amber-200">
                                    Enable Skill Check (2 Success / 2 Failure Outcomes)
                                  </span>
                                </label>

                                {isCheck && (
                                  <div className="flex items-center gap-2">
                                    <select
                                      aria-label="Option check attribute"
                                      value={checkAttr}
                                      onChange={(e) =>
                                        updateOptionActionPatch(idx, {
                                          isCheck: true,
                                          checkAttribute: e.target.value as Attribute,
                                        })
                                      }
                                      className="bg-stone-950 border border-stone-700 rounded px-2 py-1 text-xs font-mono font-bold uppercase text-amber-300"
                                    >
                                      {(['str', 'dex', 'con', 'int', 'wis', 'cha'] as Attribute[]).map((a) => (
                                        <option key={a} value={a}>
                                          {a.toUpperCase()}
                                        </option>
                                      ))}
                                    </select>
                                    <span className="text-[10px] font-bold uppercase text-stone-400">DC</span>
                                    <input
                                      type="number"
                                      aria-label="Option difficulty class"
                                      value={dc}
                                      onChange={(e) =>
                                        updateOptionActionPatch(idx, {
                                          isCheck: true,
                                          difficultyClass: parseInt(e.target.value, 10) || 10,
                                        })
                                      }
                                      className="w-14 bg-stone-950 border border-stone-700 rounded px-1.5 py-1 text-xs font-mono text-center text-white"
                                    />
                                  </div>
                                )}
                              </div>

                              {isCheck ? (
                                <div className="space-y-3">
                                  <div className="flex flex-wrap gap-1.5">
                                    {(
                                      [
                                        { key: 'success', label: 'Success #1', tone: 'emerald' },
                                        { key: 'successAlt', label: 'Success #2', tone: 'amber' },
                                        { key: 'failure', label: 'Failure #1', tone: 'red' },
                                        { key: 'failureAlt', label: 'Failure #2', tone: 'rose' },
                                      ] as const
                                    ).map((tab) => {
                                      const configured = hasConfiguredOutcome(mergedOutcome(tab.key));
                                      const selected = activeBranch === tab.key;
                                      return (
                                        <button
                                          key={tab.key}
                                          type="button"
                                          data-testid={`opt-${idx}-check-tab-${tab.key}`}
                                          onClick={() =>
                                            setOptionCheckTab((prev) => ({ ...prev, [optKey]: tab.key }))
                                          }
                                          className={`px-2.5 py-1 rounded text-[11px] font-bold uppercase border flex items-center gap-1.5 cursor-pointer transition-colors ${
                                            selected
                                              ? tab.tone === 'emerald'
                                                ? 'bg-emerald-950/80 border-emerald-500 text-emerald-200'
                                                : tab.tone === 'amber'
                                                  ? 'bg-amber-950/80 border-amber-500 text-amber-200'
                                                  : tab.tone === 'red'
                                                    ? 'bg-red-950/80 border-red-500 text-red-200'
                                                    : 'bg-rose-950/85 border-rose-500 text-rose-200'
                                              : 'bg-stone-950 border-stone-800 text-stone-400 hover:text-stone-200'
                                          }`}
                                        >
                                          {tab.label}
                                          {(tab.key === 'successAlt' || tab.key === 'failureAlt') && configured && (
                                            <span className="w-1.5 h-1.5 rounded-full bg-current" />
                                          )}
                                        </button>
                                      );
                                    })}
                                  </div>

                                  {isAltBranch && (
                                    <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded bg-stone-950/80 border border-stone-800">
                                      <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-stone-200">
                                        <input
                                          type="checkbox"
                                          checked={altEnabled}
                                          onChange={(e) => {
                                            if (!e.target.checked) {
                                              updateOptionOutcomeBranch(idx, activeBranch, undefined);
                                            } else {
                                              updateOptionOutcomeBranch(
                                                idx,
                                                activeBranch,
                                                activeBranch === 'successAlt'
                                                  ? {
                                                      title: 'Great Success',
                                                      log: 'You surpass expectations! (+20 XP)',
                                                      effects: [{ target: 'PLAYER', field: 'stats.xp', op: 'ADD', value: 20 }],
                                                      trigger: 'CLOSE',
                                                    }
                                                  : {
                                                      title: 'Harsh Backfire',
                                                      log: 'Your blunder proves costly! (-6 HP)',
                                                      effects: [{ target: 'PLAYER', field: 'stats.hp', op: 'SUB', value: 6 }],
                                                      trigger: 'CLOSE',
                                                    }
                                              );
                                            }
                                          }}
                                        />
                                        Enable {activeBranch === 'successAlt' ? 'Success #2' : 'Failure #2'}
                                      </label>

                                      {altEnabled && (
                                        <div className="flex flex-wrap items-center gap-2">
                                          <select
                                            value={altMode}
                                            onChange={(e) =>
                                              updateOptionActionPatch(idx, {
                                                [altModeField]: e.target.value as SkillCheckAltMode,
                                              })
                                            }
                                            className="bg-stone-900 border border-stone-700 rounded px-2 py-1 text-[11px] text-amber-200 font-semibold"
                                          >
                                            <option value="BY_MARGIN">
                                              {activeBranch === 'successAlt'
                                                ? 'Roll Margin / Nat 20'
                                                : 'Roll Margin / Nat 1'}
                                            </option>
                                            <option value="RANDOM_CHANCE">Random Chance %</option>
                                          </select>
                                          {altMode === 'BY_MARGIN' ? (
                                            <label className="flex items-center gap-1 text-[11px] font-mono text-stone-300">
                                              Margin ≥
                                              <input
                                                type="number"
                                                min={1}
                                                max={15}
                                                value={altMargin}
                                                onChange={(e) =>
                                                  updateOptionActionPatch(idx, {
                                                    [altMarginField]: Math.max(1, parseInt(e.target.value, 10) || 4),
                                                  })
                                                }
                                                className="w-12 bg-stone-900 border border-stone-700 rounded px-1 py-0.5 text-center text-white"
                                              />
                                            </label>
                                          ) : (
                                            <label className="flex items-center gap-1 text-[11px] font-mono text-stone-300">
                                              Chance
                                              <input
                                                type="number"
                                                min={1}
                                                max={99}
                                                value={altChance}
                                                onChange={(e) =>
                                                  updateOptionActionPatch(idx, {
                                                    [altChanceField]: Math.max(
                                                      1,
                                                      Math.min(99, parseInt(e.target.value, 10) || 50)
                                                    ),
                                                  })
                                                }
                                                className="w-12 bg-stone-900 border border-stone-700 rounded px-1 py-0.5 text-center text-white"
                                              />
                                              %
                                            </label>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  )}

                                  {(!isAltBranch || altEnabled) && (
                                    <div className="space-y-2.5 bg-stone-950/70 border border-stone-800 rounded-lg p-3">
                                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                                        <div className="sm:col-span-5">
                                          <label className="block text-[10px] font-bold text-amber-400/90 uppercase mb-1">
                                            Outcome Title
                                          </label>
                                          <input
                                            value={currentBranchOutcome?.title || ''}
                                            onChange={(e) =>
                                              updateOptionOutcomeBranch(idx, activeBranch, {
                                                ...(currentBranchOutcome || {}),
                                                title: e.target.value,
                                              })
                                            }
                                            className="w-full bg-stone-900 border border-stone-700 rounded px-2 py-1 text-xs font-semibold text-amber-200"
                                            placeholder="e.g. Caught & Fined / Watch Commendation"
                                          />
                                        </div>
                                        <div className="sm:col-span-4">
                                          <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">
                                            Outcome Trigger
                                          </label>
                                          <select
                                            value={currentBranchOutcome?.trigger || ''}
                                            onChange={(e) =>
                                              updateOptionOutcomeBranch(idx, activeBranch, {
                                                ...(currentBranchOutcome || {}),
                                                trigger: (e.target.value || undefined) as any,
                                              })
                                            }
                                            className="w-full bg-stone-900 border border-stone-700 rounded px-2 py-1 text-xs text-blue-300 font-bold"
                                          >
                                            <option value="">None (Effects Only)</option>
                                            <option value="CLOSE">Close Card / Outcome Card</option>
                                            <option value="COMBAT">Start Combat</option>
                                            <option value="SIEGE">Start Siege (Combat)</option>
                                            <option value="DEFEND">Defend Settlement (Combat)</option>
                                            <option value="TRADE">Open Trade</option>
                                            <option value="ALCHEMY">Open Alchemy</option>
                                            <option value="MAP">Open World Map</option>
                                          </select>
                                        </div>
                                        <div className="sm:col-span-3 flex items-end">
                                          <span className="text-[10px] font-mono text-stone-500">
                                            Editing {activeBranch}
                                          </span>
                                        </div>
                                      </div>

                                      <div>
                                        <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">
                                          Outcome Log Message
                                        </label>
                                        <input
                                          value={currentBranchOutcome?.log || ''}
                                          onChange={(e) =>
                                            updateOptionOutcomeBranch(idx, activeBranch, {
                                              ...(currentBranchOutcome || {}),
                                              log: e.target.value,
                                            })
                                          }
                                          className="w-full bg-stone-900 border border-stone-700 rounded px-2 py-1 text-xs text-stone-200"
                                          placeholder="Describe what happens on this outcome..."
                                        />
                                      </div>

                                      <EffectListEditor
                                        effects={currentBranchOutcome?.effects || []}
                                        onChange={(nextEffs) =>
                                          updateOptionOutcomeBranch(idx, activeBranch, {
                                            ...(currentBranchOutcome || {}),
                                            effects: nextEffs,
                                          })
                                        }
                                        agents={agentsMap}
                                        worldNodes={worldNodesMap}
                                        factions={factionsList}
                                        items={itemsMap}
                                        storyNodes={storyNodesList}
                                        actionsMap={actionTemplates}
                                        narratives={narrativesList}
                                        quests={questsList}
                                        customAudioAssets={customAudioList}
                                        addButtonLabel="Add Outcome Effect"
                                        testIdPrefix={`opt-${idx}-${activeBranch}-effects`}
                                      />

                                      <CombatOutcomesSection
                                        outcome={currentBranchOutcome || {}}
                                        onChange={(nextOutcome) =>
                                          updateOptionOutcomeBranch(idx, activeBranch, nextOutcome)
                                        }
                                        testIdPrefix={`opt-${idx}-${activeBranch}-combat`}
                                        renderEffectList={(effs, onEffsChange, prefix) => (
                                          <EffectListEditor
                                            effects={effs}
                                            onChange={onEffsChange}
                                            agents={agentsMap}
                                            worldNodes={worldNodesMap}
                                            factions={factionsList}
                                            items={itemsMap}
                                            storyNodes={storyNodesList}
                                            actionsMap={actionTemplates}
                                            narratives={narrativesList}
                                            quests={questsList}
                                            customAudioAssets={customAudioList}
                                            addButtonLabel="Add Post-Combat Effect"
                                            testIdPrefix={prefix}
                                          />
                                        )}
                                      />
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <p className="text-[11px] text-stone-400">
                                  Toggle &ldquo;Enable Skill Check&rdquo; above to turn this card choice into an attribute roll with up to 2 distinct Success outcomes and 2 distinct Failure outcomes.
                                </p>
                              )}
                            </div>
                          );
                        })()}

                        {/* PANEL 3: VARIABLE-THRESHOLD VARIANTS */}
                        {activePanel === 'variants' && (
                          <div
                            data-testid={`opt-${idx}-variants-panel`}
                            className="bg-stone-900/60 border border-sky-900/50 rounded-lg p-3 space-y-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="text-[11px] text-stone-300">
                                When a variant&apos;s variable conditions match, this card option automatically transforms into the highest-priority matching variant!
                              </p>
                              <button
                                type="button"
                                data-testid={`opt-${idx}-add-variant-btn`}
                                onClick={() => addOptionVariant(idx)}
                                className="text-[11px] font-bold text-sky-300 hover:text-sky-200 flex items-center gap-1 bg-sky-950/60 border border-sky-700/60 px-2.5 py-1 rounded cursor-pointer"
                              >
                                <Plus size={12} /> Add Threshold Variant
                              </button>
                            </div>

                            {(opt.variants || []).length === 0 ? (
                              <div className="text-[11px] text-stone-500 italic p-2 bg-stone-950/60 rounded border border-stone-800">
                                No threshold variants yet. Click &ldquo;Add Threshold Variant&rdquo; to make this option change at different relation, trust, fear, or world variable levels.
                              </div>
                            ) : (
                              <div className="space-y-3">
                                {(opt.variants || []).map((variant, vIdx) => {
                                  const vAction = variant.action || { id: `act_v_${vIdx}`, success: {} };
                                  const vTemplate = actionTemplates[vAction.id];
                                  const vEffects =
                                    vAction.success?.effects !== undefined
                                      ? vAction.success.effects
                                      : vTemplate?.success?.effects || [];
                                  const vTrigger =
                                    vAction.success?.trigger ?? vTemplate?.success?.trigger ?? 'CLOSE';
                                  const vLog =
                                    vAction.success?.log ?? vTemplate?.success?.log ?? '';

                                  return (
                                    <div
                                      key={variant.id || vIdx}
                                      className="bg-stone-950 border border-sky-800/40 rounded-lg p-3 space-y-3"
                                    >
                                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-800 pb-2">
                                        <span className="text-[10px] font-mono font-bold uppercase text-sky-300">
                                          Variant #{vIdx + 1}
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => removeOptionVariant(idx, vIdx)}
                                          className="text-stone-500 hover:text-red-400 text-[11px] flex items-center gap-1 cursor-pointer"
                                        >
                                          <Trash2 size={12} /> Remove Variant
                                        </button>
                                      </div>

                                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                                        <div className="sm:col-span-5">
                                          <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">
                                            Morphed Option Label
                                          </label>
                                          <input
                                            value={variant.label}
                                            onChange={(e) =>
                                              updateOptionVariant(idx, vIdx, {
                                                label: e.target.value,
                                              })
                                            }
                                            className="w-full bg-stone-900 border border-stone-700 rounded px-2 py-1 text-xs font-bold text-white"
                                          />
                                        </div>
                                        <div className="sm:col-span-2">
                                          <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">
                                            Priority
                                          </label>
                                          <input
                                            type="number"
                                            value={variant.priority ?? 10}
                                            onChange={(e) =>
                                              updateOptionVariant(idx, vIdx, {
                                                priority: parseInt(e.target.value, 10) || 0,
                                              })
                                            }
                                            className="w-full bg-stone-900 border border-stone-700 rounded px-2 py-1 text-xs font-mono text-center text-white"
                                          />
                                        </div>
                                        <div className="sm:col-span-5">
                                          <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">
                                            Outcome Trigger
                                          </label>
                                          <select
                                            value={vTrigger}
                                            onChange={(e) =>
                                              updateOptionVariant(idx, vIdx, {
                                                action: {
                                                  ...vAction,
                                                  success: {
                                                    ...(vAction.success || {}),
                                                    trigger: (e.target.value || undefined) as any,
                                                  },
                                                },
                                              })
                                            }
                                            className="w-full bg-stone-900 border border-stone-700 rounded px-2 py-1 text-xs text-blue-300 font-bold"
                                          >
                                            <option value="">None (Effects Only)</option>
                                            <option value="CLOSE">Close Card / Continue</option>
                                            <option value="COMBAT">Start Combat</option>
                                            <option value="SIEGE">Start Siege (Combat)</option>
                                            <option value="DEFEND">Defend Settlement (Combat)</option>
                                            <option value="TRADE">Open Trade</option>
                                            <option value="ALCHEMY">Open Alchemy</option>
                                            <option value="MAP">Open World Map</option>
                                          </select>
                                        </div>
                                      </div>

                                      <div>
                                        <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">
                                          Variant Outcome Log
                                        </label>
                                        <input
                                          value={vLog}
                                          onChange={(e) =>
                                            updateOptionVariant(idx, vIdx, {
                                              action: {
                                                ...vAction,
                                                success: {
                                                  ...(vAction.success || {}),
                                                  log: e.target.value,
                                                },
                                              },
                                            })
                                          }
                                          className="w-full bg-stone-900 border border-stone-700 rounded px-2 py-1 text-xs text-stone-200"
                                        />
                                      </div>

                                      <ConditionListEditor
                                        conditions={variant.conditions || []}
                                        onChange={(nextConds) =>
                                          updateOptionVariant(idx, vIdx, { conditions: nextConds })
                                        }
                                        factions={factionsList}
                                        compact
                                        addButtonLabel="Add Threshold"
                                        emptyText="Add at least one variable condition for this variant."
                                      />

                                      <EffectListEditor
                                        effects={vEffects}
                                        onChange={(nextEffs) =>
                                          updateOptionVariant(idx, vIdx, {
                                            action: {
                                              ...vAction,
                                              success: {
                                                ...(vAction.success || {}),
                                                effects: nextEffs,
                                              },
                                            },
                                          })
                                        }
                                        agents={agentsMap}
                                        worldNodes={worldNodesMap}
                                        factions={factionsList}
                                        items={itemsMap}
                                        storyNodes={storyNodesList}
                                        actionsMap={actionTemplates}
                                        narratives={narrativesList}
                                        quests={questsList}
                                        customAudioAssets={customAudioList}
                                        addButtonLabel="Add Variant Effect"
                                      />

                                      <CombatOutcomesSection
                                        outcome={{
                                          ...(vTemplate?.success || {}),
                                          ...(vAction.success || {}),
                                          trigger: vTrigger as any,
                                        }}
                                        onChange={(nextOutcome) =>
                                          updateOptionVariant(idx, vIdx, {
                                            action: {
                                              ...vAction,
                                              success: nextOutcome,
                                            },
                                          })
                                        }
                                        testIdPrefix={`opt-${idx}-var-${vIdx}-combat`}
                                        renderEffectList={(effs, onEffsChange, prefix) => (
                                          <EffectListEditor
                                            effects={effs}
                                            onChange={onEffsChange}
                                            agents={agentsMap}
                                            worldNodes={worldNodesMap}
                                            factions={factionsList}
                                            items={itemsMap}
                                            storyNodes={storyNodesList}
                                            actionsMap={actionTemplates}
                                            narratives={narrativesList}
                                            quests={questsList}
                                            customAudioAssets={customAudioList}
                                            addButtonLabel="Add Post-Combat Effect"
                                            testIdPrefix={prefix}
                                          />
                                        )}
                                      />
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-center h-full text-stone-600 font-bold uppercase text-xs tracking-widest flex-col gap-2">
              <Book size={48} className="opacity-20" />
              Select an Event from the left sidebar
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
