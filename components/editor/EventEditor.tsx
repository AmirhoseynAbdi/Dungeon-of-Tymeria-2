import React, { useState, useEffect } from 'react';
import {
  ActionDefinition,
  CardSwipeSlot,
  EventDefinition,
  EventOption,
  FactionDefinition,
} from '../../types';
import { StatStepper } from './shared/StatStepper';
import { ConditionListEditor } from './shared/VariableRuleBuilder';
import {
  Save,
  ArrowLeft,
  Book,
  Plus,
  Trash2,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Sliders,
  Dices,
  ExternalLink,
  ArrowRightLeft,
  Film,
  Zap,
  AlertCircle,
} from 'lucide-react';
import { modService } from '../../services/modService';
import { renameEventInList } from '../../services/editorInputService';
import { useGame } from '../../context/GameContext';

interface EventEditorProps {
  onBack: () => void;
  initialSelectedId?: string | null;
  onEditAction?: (actionId: string) => void;
}

const DIRECTION_SLOTS: Array<{
  slot: CardSwipeSlot;
  label: string;
  arrow: string;
  badgeClass: string;
}> = [
  {
    slot: 'LEFT',
    label: 'Left Swipe',
    arrow: '←',
    badgeClass: 'text-emerald-300 border-emerald-700/60 bg-emerald-950/50',
  },
  {
    slot: 'RIGHT',
    label: 'Right Swipe',
    arrow: '→',
    badgeClass: 'text-rose-300 border-rose-700/60 bg-rose-950/50',
  },
  {
    slot: 'UP',
    label: 'Up Swipe',
    arrow: '↑',
    badgeClass: 'text-sky-300 border-sky-700/60 bg-sky-950/50',
  },
  {
    slot: 'DOWN',
    label: 'Down Swipe',
    arrow: '↓',
    badgeClass: 'text-amber-300 border-amber-700/60 bg-amber-950/50',
  },
];

const getSlotMeta = (slot: CardSwipeSlot | undefined, fallbackIdx: number) => {
  if (slot) {
    const found = DIRECTION_SLOTS.find((d) => d.slot === slot);
    if (found) return found;
  }
  return DIRECTION_SLOTS[fallbackIdx % DIRECTION_SLOTS.length];
};

const summarizeCardAction = (action?: ActionDefinition): string[] => {
  if (!action) return ['No Card Action linked'];
  const badges: string[] = [];
  if (action.isCheck) {
    badges.push(
      `${(action.checkAttribute || 'str').toUpperCase()} DC ${action.difficultyClass ?? 10}`
    );
  }
  if (action.success?.trigger) {
    badges.push(action.success.trigger);
  }
  if (action.success?.cutsceneId) {
    badges.push('Cutscene');
  }
  const fxCount =
    (action.success?.effects?.length || 0) + (action.failure?.effects?.length || 0);
  if (fxCount > 0) {
    badges.push(`${fxCount} effect${fxCount === 1 ? '' : 's'}`);
  }
  if (action.reqGold && action.reqGold > 0) {
    badges.push(`${action.reqGold}g`);
  }
  if (action.reqItemId) {
    badges.push(`Item: ${action.reqItemId}`);
  }
  if (
    action.success?.outcomeDisplayMode === 'CUSTOM' ||
    action.failure?.outcomeDisplayMode === 'CUSTOM' ||
    action.successAlt?.outcomeDisplayMode === 'CUSTOM' ||
    action.failureAlt?.outcomeDisplayMode === 'CUSTOM'
  ) {
    badges.push('Custom Outcome');
  }
  if (badges.length === 0) {
    badges.push(action.success?.log ? 'Log Outcome' : 'Simple Action');
  }
  return badges;
};

export const EventEditor: React.FC<EventEditorProps> = ({
  onBack,
  initialSelectedId,
  onEditAction,
}) => {
  const { actions } = useGame();
  const [events, setEvents] = useState<EventDefinition[]>([]);
  const [actionTemplates, setActionTemplates] = useState<Record<string, ActionDefinition>>({});
  const [factionsList, setFactionsList] = useState<FactionDefinition[]>([]);
  const [deletedIds, setDeletedIds] = useState<string[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [eventIdDraft, setEventIdDraft] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [showFallbackConditions, setShowFallbackConditions] = useState(false);

  useEffect(() => {
    setEventIdDraft(selectedId || '');
  }, [selectedId]);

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
    setFactionsList(modService.getMergedFactions(mods));

    const firstActionId = loadedActions['act_villager_chat']
      ? 'act_villager_chat'
      : Object.keys(loadedActions)[0] || 'act_leave';
    const leaveActionId = loadedActions['act_leave'] ? 'act_leave' : firstActionId;

    if (initialSelectedId === '__NEW__') {
      const id = `tpl_${Date.now()}`;
      const newEvent: EventDefinition = {
        id,
        priority: 25,
        title: 'New Action Template',
        description: '{{target.name}} awaits your decision at {{location.name}}.',
        conditions: [],
        options: [
          {
            id: `opt_left_${Date.now()}`,
            label: loadedActions[firstActionId]?.label || 'Engage',
            slot: 'LEFT',
            action: { id: firstActionId },
          },
          {
            id: `opt_right_${Date.now()}`,
            label: loadedActions[leaveActionId]?.label || 'Leave',
            slot: 'RIGHT',
            action: { id: leaveActionId },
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

  const commitEventIdRename = (): {
    nextEvents: EventDefinition[];
    nextDeletedIds: string[];
  } | null => {
    if (!selectedId) return { nextEvents: events, nextDeletedIds: deletedIds };
    const res = renameEventInList(events, selectedId, eventIdDraft);
    if (!res.ok) {
      showToast(res.error);
      setEventIdDraft(selectedId);
      return null;
    }
    if (!res.renamed) {
      setEventIdDraft(selectedId);
      return { nextEvents: events, nextDeletedIds: deletedIds };
    }
    const nextDeletedIds = [
      ...deletedIds.filter((id) => id !== res.nextId && id !== selectedId),
      selectedId,
    ];
    setEvents(res.nextEvents);
    setDeletedIds(nextDeletedIds);
    setSelectedId(res.nextId);
    setEventIdDraft(res.nextId);
    showToast(`Renamed template ID to "${res.nextId}"`);
    return { nextEvents: res.nextEvents, nextDeletedIds };
  };

  const handleSave = () => {
    let eventsToSave = events;
    let deletedToSave = deletedIds;
    if (selectedId && eventIdDraft.trim() !== selectedId) {
      const committed = commitEventIdRename();
      if (!committed) return;
      eventsToSave = committed.nextEvents;
      deletedToSave = committed.nextDeletedIds;
    }
    modService.saveAllEvents(eventsToSave, deletedToSave);
    actions.reloadMods();
    showToast('Saved all Action Templates!');
  };

  const createNew = () => {
    const actionIds = Object.keys(actionTemplates);
    const firstActionId = actionTemplates['act_villager_chat']
      ? 'act_villager_chat'
      : actionIds[0] || 'act_leave';
    const leaveActionId = actionTemplates['act_leave'] ? 'act_leave' : firstActionId;

    const id = `tpl_${Date.now()}`;
    const newEvent: EventDefinition = {
      id,
      priority: 20,
      title: 'New Action Template',
      description: '{{target.name}} faces you in {{location.name}}.',
      conditions: [],
      options: [
        {
          id: `opt_${Date.now()}_left`,
          label: actionTemplates[firstActionId]?.label || 'Engage',
          slot: 'LEFT',
          action: { id: firstActionId },
        },
        {
          id: `opt_${Date.now()}_right`,
          label: actionTemplates[leaveActionId]?.label || 'Leave',
          slot: 'RIGHT',
          action: { id: leaveActionId },
        },
      ],
    };
    setEvents((prev) => [newEvent, ...prev]);
    setSelectedId(id);
    showToast('Created Action Template — map 1–4 Card Actions to directions, then attach to any NPC.');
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
    showToast(`Removed template "${target?.title || id}"`);
  };

  const updateSelected = (updates: Partial<EventDefinition>) => {
    if (!selectedId) return;
    setEvents((prev) => prev.map((e) => (e.id === selectedId ? { ...e, ...updates } : e)));
  };

  const selectedEvent = events.find((e) => e.id === selectedId);
  const allActionsList = Object.values(actionTemplates) as ActionDefinition[];

  const addDirectionalAction = () => {
    if (!selectedEvent) return;
    if (selectedEvent.options.length >= 4) {
      showToast('An Action Template holds at most 4 swipe directions (Left, Right, Up, Down).');
      return;
    }

    const usedSlots = new Set<CardSwipeSlot>(
      selectedEvent.options.map((opt, idx) => opt.slot || DIRECTION_SLOTS[idx % 4].slot)
    );
    const nextSlot =
      DIRECTION_SLOTS.find((d) => !usedSlots.has(d.slot))?.slot ||
      DIRECTION_SLOTS[selectedEvent.options.length % 4].slot;

    const defaultActionId = actionTemplates['act_leave']
      ? 'act_leave'
      : allActionsList[0]?.id || 'act_leave';

    const newOpt: EventOption = {
      id: `opt_${Date.now()}`,
      label: actionTemplates[defaultActionId]?.label || '',
      slot: nextSlot,
      action: { id: defaultActionId },
    };
    updateSelected({ options: [...selectedEvent.options, newOpt] });
  };

  const removeDirectionalAction = (idx: number) => {
    if (!selectedEvent) return;
    if (selectedEvent.options.length <= 1) {
      showToast('Keep at least 1 Card Action in this template.');
      return;
    }
    const nextOpts = [...selectedEvent.options];
    nextOpts.splice(idx, 1);
    updateSelected({ options: nextOpts });
  };

  const updateDirectionalOption = (idx: number, patch: Partial<EventOption>) => {
    if (!selectedEvent) return;
    const nextOpts = [...selectedEvent.options];
    nextOpts[idx] = { ...nextOpts[idx], ...patch };
    updateSelected({ options: nextOpts });
  };

  const handleSelectDirection = (idx: number, nextSlot: CardSwipeSlot) => {
    if (!selectedEvent) return;
    const nextOpts = [...selectedEvent.options];
    const currentSlot = nextOpts[idx].slot || DIRECTION_SLOTS[idx % 4].slot;

    // If another row already uses nextSlot, swap their directions cleanly so no two rows collide
    const conflictingIdx = nextOpts.findIndex(
      (opt, i) => i !== idx && (opt.slot || DIRECTION_SLOTS[i % 4].slot) === nextSlot
    );
    nextOpts[idx] = { ...nextOpts[idx], slot: nextSlot };
    if (conflictingIdx >= 0) {
      nextOpts[conflictingIdx] = { ...nextOpts[conflictingIdx], slot: currentSlot };
    }
    updateSelected({ options: nextOpts });
  };

  const handleLinkCardAction = (idx: number, actionId: string) => {
    if (!selectedEvent) return;
    const picked = actionTemplates[actionId];
    const prevOpt = selectedEvent.options[idx];
    const nextOpts = [...selectedEvent.options];
    // Store clean thin reference `{ id }` so edits in Card Actions propagate live to every template!
    nextOpts[idx] = {
      ...prevOpt,
      label: prevOpt.label?.trim() ? prevOpt.label : picked?.label || '',
      action: { id: actionId },
    };
    updateSelected({ options: nextOpts });
  };

  const filteredEvents = events.filter(
    (e) =>
      e.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      e.id.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div
      data-testid="action-templates-editor"
      className="flex flex-col h-full bg-stone-950 text-stone-200 overflow-hidden"
    >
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
          <div>
            <h2 className="text-base md:text-lg font-serif font-bold text-rpg-gold tracking-widest uppercase flex items-center gap-2">
              <Book size={18} /> Action Templates
            </h2>
            <p className="text-[11px] text-stone-400 hidden sm:block">
              Map 1–4 Card Actions to swipe directions (← → ↑ ↓) · Attach conditionally in NPC Designer
            </p>
          </div>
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
            data-testid="new-action-template-btn"
            onClick={createNew}
            className="bg-stone-800 hover:bg-stone-700 text-amber-400 border border-amber-700/50 px-3 py-1.5 rounded-lg flex items-center gap-1.5 font-bold text-xs uppercase tracking-wider cursor-pointer"
          >
            <Plus size={15} /> New Template
          </button>
          {selectedEvent && (
            <button
              type="button"
              onClick={() => deleteEvent(selectedEvent.id)}
              className="bg-red-950/70 hover:bg-red-900 text-red-300 border border-red-800/70 px-3 py-1.5 rounded-lg flex items-center gap-1.5 font-bold text-xs uppercase tracking-wider cursor-pointer"
            >
              <Trash2 size={15} /> Remove
            </button>
          )}
          <button
            type="button"
            data-testid="save-action-templates-btn"
            onClick={handleSave}
            className="bg-emerald-700 hover:bg-emerald-600 text-white px-4 py-1.5 rounded-lg flex items-center gap-1.5 font-bold text-xs uppercase tracking-wider shadow-lg transition-all cursor-pointer"
          >
            <Save size={15} /> Save Templates
          </button>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {/* LEFT SIDEBAR: TEMPLATE LIST */}
        <div className="flex flex-col overflow-y-auto shrink-0 bg-stone-900 border-r border-stone-800 w-64 md:w-72">
          <div className="p-3 border-b border-stone-800 bg-stone-900 sticky top-0 z-10 flex gap-2">
            <input
              className="bg-stone-950 border border-stone-800 rounded-lg px-2.5 py-1.5 text-xs text-white w-full outline-none focus:border-rpg-gold"
              placeholder="Search action templates..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            <button
              type="button"
              onClick={createNew}
              aria-label="Create new action template"
              className="bg-stone-800 hover:bg-stone-700 border border-stone-700 rounded-lg px-2.5 text-rpg-gold hover:text-white cursor-pointer"
            >
              <Plus size={16} />
            </button>
          </div>
          <div className="p-2 space-y-1">
            {filteredEvents.map((e) => (
              <div
                key={e.id}
                onClick={() => setSelectedId(e.id)}
                className={`group flex items-center justify-between p-2.5 rounded-lg cursor-pointer transition-all border ${
                  selectedId === e.id
                    ? 'bg-stone-800 border-rpg-gold/60 text-white'
                    : 'border-transparent text-stone-400 hover:bg-stone-800/50 hover:text-stone-200'
                }`}
              >
                <div className="min-w-0">
                  <div className="font-bold text-xs truncate">{e.title}</div>
                  <div className="text-[10px] text-stone-500 font-mono truncate">
                    {e.options.length} action{e.options.length === 1 ? '' : 's'} · Pri {e.priority}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(ev) => {
                    ev.stopPropagation();
                    deleteEvent(e.id);
                  }}
                  aria-label={`Delete ${e.title}`}
                  className="text-stone-600 hover:text-red-400 p-1 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* RIGHT: STREAMLINED TEMPLATE EDITOR */}
        <div className="flex-1 overflow-y-auto p-4 md:p-6 bg-stone-950">
          {selectedEvent ? (
            <div className="max-w-4xl mx-auto space-y-6 pb-12">
              {/* SECTION 1: TEMPLATE IDENTITY & "!" ALERT EXPLANATION */}
              <div className="bg-stone-900/60 p-4 md:p-5 rounded-xl border border-stone-800 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-stone-800">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-rpg-gold">
                    Template Details
                  </h3>
                  <span className="text-[11px] text-stone-400 font-mono">
                    Card Actions define behavior · NPC Designer controls conditions
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                  <div className="md:col-span-4">
                    <label className="block text-[10px] font-bold uppercase text-stone-500 mb-1">
                      Template ID
                    </label>
                    <input
                      data-testid="event-id-input"
                      value={eventIdDraft}
                      onChange={(e) => setEventIdDraft(e.target.value)}
                      onBlur={() => commitEventIdRename()}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') e.currentTarget.blur();
                      }}
                      className="w-full bg-stone-950 border border-stone-700 focus:border-rpg-gold outline-none rounded p-2 text-xs font-mono text-amber-300"
                    />
                  </div>
                  <div className="md:col-span-6">
                    <label className="block text-[10px] font-bold uppercase text-stone-500 mb-1">
                      Template Name
                    </label>
                    <input
                      data-testid="event-title-input"
                      value={selectedEvent.title}
                      onChange={(e) => updateSelected({ title: e.target.value })}
                      className="w-full bg-stone-950 border border-stone-700 focus:border-rpg-gold outline-none rounded p-2 text-sm font-bold text-white"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[10px] font-bold uppercase text-stone-500 mb-1">
                      Priority
                    </label>
                    <StatStepper
                      value={selectedEvent.priority}
                      onChange={(v) => updateSelected({ priority: v })}
                      min={0}
                      max={999}
                    />
                  </div>
                </div>

                <div>
                  <label className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-stone-400 mb-1">
                    <AlertCircle size={12} className="text-amber-400" />
                    Encounter Explanation (Shown when player clicks the &ldquo;!&rdquo; button on the card)
                  </label>
                  <textarea
                    data-testid="event-description-input"
                    rows={2}
                    value={selectedEvent.description}
                    onChange={(e) => updateSelected({ description: e.target.value })}
                    placeholder="Describe the encounter context (supports {{target.name}}, {{location.name}})..."
                    className="w-full bg-stone-950 border border-stone-700 focus:border-rpg-gold outline-none rounded p-2.5 text-xs text-stone-200 leading-relaxed"
                  />
                </div>
              </div>

              {/* SECTION 2: 1-4 DIRECTIONAL CARD ACTIONS */}
              <div className="bg-stone-900/60 p-4 md:p-5 rounded-xl border border-stone-800 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-stone-800">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-rpg-gold flex items-center gap-1.5">
                      <ArrowRightLeft size={14} /> Directional Card Actions ({selectedEvent.options.length}/4)
                    </h3>
                    <p className="text-[11px] text-stone-400 mt-0.5">
                      Assign 1 to 4 Card Actions and choose which swipe direction triggers each action. All outcomes, dice checks, triggers &amp; effects live in <strong>Card Actions</strong>.
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="add-directional-action-btn"
                    onClick={addDirectionalAction}
                    disabled={selectedEvent.options.length >= 4}
                    className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 disabled:opacity-40 text-amber-200 border border-amber-600/40 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Plus size={14} /> Add Direction
                  </button>
                </div>

                <div className="space-y-3">
                  {selectedEvent.options.map((opt, idx) => {
                    const effectiveSlot = opt.slot || DIRECTION_SLOTS[idx % 4].slot;
                    const slotMeta = getSlotMeta(effectiveSlot, idx);
                    const linkedActionId = opt.action?.id || '';
                    const linkedTemplate = linkedActionId
                      ? actionTemplates[linkedActionId]
                      : undefined;
                    const resolvedAction = linkedTemplate || opt.action;
                    const summaryBadges = summarizeCardAction(resolvedAction);

                    return (
                      <div
                        key={opt.id || idx}
                        data-testid={`template-direction-row-${idx}`}
                        className="rounded-xl bg-stone-950/90 border border-stone-800 p-3.5 space-y-2.5"
                      >
                        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
                          {/* Swipe Direction Picker */}
                          <div className="md:col-span-3">
                            <label className="block text-[10px] font-bold uppercase text-stone-500 mb-1">
                              Swipe Direction
                            </label>
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`px-2 py-2 rounded-lg border text-xs font-mono font-bold shrink-0 ${slotMeta.badgeClass}`}
                              >
                                {slotMeta.arrow}
                              </span>
                              <select
                                data-testid={`template-direction-select-${idx}`}
                                value={effectiveSlot}
                                onChange={(e) =>
                                  handleSelectDirection(idx, e.target.value as CardSwipeSlot)
                                }
                                className="flex-1 min-w-0 bg-stone-900 border border-stone-700 rounded-lg px-2 py-2 text-xs text-stone-100 font-semibold outline-none focus:border-rpg-gold"
                              >
                                {DIRECTION_SLOTS.map((d) => (
                                  <option key={d.slot} value={d.slot}>
                                    {d.arrow} {d.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>

                          {/* Card Action Picker */}
                          <div className="md:col-span-5">
                            <label className="block text-[10px] font-bold uppercase text-stone-500 mb-1">
                              Card Action (Behavior)
                            </label>
                            <select
                              data-testid={`template-action-select-${idx}`}
                              value={linkedActionId}
                              onChange={(e) => handleLinkCardAction(idx, e.target.value)}
                              className="w-full bg-stone-900 border border-stone-700 rounded-lg px-2.5 py-2 text-xs font-mono text-amber-200 outline-none focus:border-rpg-gold"
                            >
                              {!linkedTemplate && linkedActionId && (
                                <option value={linkedActionId}>
                                  {linkedActionId} (Inline / Custom)
                                </option>
                              )}
                              {allActionsList.map((act) => (
                                <option key={act.id} value={act.id}>
                                  {act.label ? `${act.label} (${act.id})` : act.id}
                                </option>
                              ))}
                            </select>
                          </div>

                          {/* Swipe Display Label */}
                          <div className="md:col-span-3">
                            <label className="block text-[10px] font-bold uppercase text-stone-500 mb-1">
                              Button / Swipe Label
                            </label>
                            <input
                              data-testid={`template-label-input-${idx}`}
                              value={opt.label}
                              onChange={(e) =>
                                updateDirectionalOption(idx, { label: e.target.value })
                              }
                              placeholder={linkedTemplate?.label || 'Inherits Action label'}
                              className="w-full bg-stone-900 border border-stone-700 focus:border-rpg-gold outline-none rounded-lg px-2.5 py-2 text-xs text-white"
                            />
                          </div>

                          {/* Delete Row */}
                          <div className="md:col-span-1 flex justify-end">
                            <button
                              type="button"
                              onClick={() => removeDirectionalAction(idx)}
                              disabled={selectedEvent.options.length <= 1}
                              aria-label={`Remove direction ${idx + 1}`}
                              className="p-2 rounded-lg bg-stone-900 border border-stone-800 text-stone-500 hover:text-red-400 disabled:opacity-35 cursor-pointer"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>

                        {/* Read-Only Summary of Linked Card Action + Quick Jump Button */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-stone-800/70">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {summaryBadges.map((badge, bIdx) => (
                              <span
                                key={bIdx}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-stone-900 border border-stone-800 text-[10px] font-mono text-stone-300"
                              >
                                {badge.includes('DC') && <Dices size={10} className="text-amber-400" />}
                                {badge === 'Cutscene' && <Film size={10} className="text-purple-400" />}
                                {badge.includes('effect') && <Zap size={10} className="text-emerald-400" />}
                                {badge}
                              </span>
                            ))}
                            {resolvedAction?.success?.log && (
                              <span className="text-[11px] text-stone-500 truncate max-w-sm">
                                &ldquo;{resolvedAction.success.log}&rdquo;
                              </span>
                            )}
                          </div>

                          {onEditAction && linkedTemplate && (
                            <button
                              type="button"
                              data-testid={`edit-linked-action-btn-${idx}`}
                              onClick={() => {
                                modService.saveAllEvents(events, deletedIds);
                                actions.reloadMods();
                                onEditAction(linkedTemplate.id);
                              }}
                              className="text-[11px] font-semibold text-amber-300 hover:text-amber-200 inline-flex items-center gap-1 cursor-pointer shrink-0"
                            >
                              Edit Card Action <ExternalLink size={11} />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* SECTION 3: OPTIONAL COLLAPSED GLOBAL FALLBACK CONDITIONS */}
              <div className="bg-stone-900/40 rounded-xl border border-stone-800/80 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowFallbackConditions((prev) => !prev)}
                  className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-stone-900/70 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <Sliders size={14} className="text-stone-400" />
                    <span className="text-xs font-bold uppercase tracking-wider text-stone-300">
                      Global Fallback Match Conditions ({selectedEvent.conditions.length})
                    </span>
                  </div>
                  <span className="text-stone-400 flex items-center gap-1 text-[11px]">
                    <span>Optional · Use NPC Designer for per-NPC conditions</span>
                    {showFallbackConditions ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                  </span>
                </button>

                {showFallbackConditions && (
                  <div className="px-4 pb-4 pt-2 border-t border-stone-800/70 space-y-2">
                    <p className="text-[11px] text-stone-400">
                      Only needed if you want this template to auto-match NPCs by role/type when they do not have an attached event in <strong>NPC Designer → Attach Event to NPC</strong>.
                    </p>
                    <ConditionListEditor
                      conditions={selectedEvent.conditions}
                      onChange={(nextConds) => updateSelected({ conditions: nextConds })}
                      addButtonLabel="Add Fallback Condition"
                      emptyText="No global fallback conditions — attach this template directly to NPCs in NPC Designer."
                      compact
                      factions={factionsList}
                      testIdPrefix="template-fallback-conds"
                    />
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="h-full flex items-center justify-center text-stone-500 text-sm">
              Select an Action Template or create a new one.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
