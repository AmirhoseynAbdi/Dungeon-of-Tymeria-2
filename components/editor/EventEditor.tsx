import React, { useState, useEffect } from 'react';
import { EventDefinition, Condition, EventOption, ActionDefinition } from '../../types';
import { StatStepper } from './shared/StatStepper';
import {
  Save,
  ArrowLeft,
  Book,
  Plus,
  Trash2,
  ShieldAlert,
  Zap,
  CheckCircle2
} from 'lucide-react';
import { modService } from '../../services/modService';
import { useGame } from '../../context/GameContext';

interface EventEditorProps {
  onBack: () => void;
  initialSelectedId?: string | null;
}

const CONDITION_TYPES = [
  'AGENT_TYPE',
  'AGENT_ROLE',
  'HAS_FACTION',
  'MIN_POWER',
  'MAX_POWER',
  'MIN_LOCATION_BLIGHT',
  'MAX_LOCATION_BLIGHT',
  'MIN_LOCATION_STABILITY',
  'MAX_LOCATION_STABILITY',
  'HAS_ITEM',
  'HAS_QUEST'
];

const SWIPE_DIRECTION_BADGES = [
  { label: 'Swipe Left ← (Primary)', color: 'text-emerald-400 border-emerald-800/60 bg-emerald-950/40' },
  { label: 'Swipe Right → (Secondary)', color: 'text-rose-400 border-rose-800/60 bg-rose-950/40' },
  { label: 'Swipe Up ↑ (3rd Option)', color: 'text-sky-400 border-sky-800/60 bg-sky-950/40' },
  { label: 'Swipe Down ↓ (4th Option)', color: 'text-amber-400 border-amber-800/60 bg-amber-950/40' }
];

export const EventEditor: React.FC<EventEditorProps> = ({ onBack, initialSelectedId }) => {
  const { actions } = useGame();
  const [events, setEvents] = useState<EventDefinition[]>([]);
  const [actionTemplates, setActionTemplates] = useState<Record<string, ActionDefinition>>({});
  const [deletedIds, setDeletedIds] = useState<string[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => {
      setStatusMsg(prev => (prev === msg ? null : prev));
    }, 3000);
  };

  useEffect(() => {
    const mods = modService.loadMods();
    const loadedEvents = modService.getMergedEvents(mods);
    const loadedActions = modService.getMergedActions(mods);
    setEvents(loadedEvents);
    setActionTemplates(loadedActions);

    if (initialSelectedId === '__NEW__') {
      const id = `evt_${Date.now()}`;
      const newEvent: EventDefinition = {
        id,
        priority: 25,
        title: 'New Card Encounter',
        description: '{{target.name}} stands before you.',
        conditions: [{ type: 'AGENT_TYPE', value: 'NPC' }],
        options: [
          {
            id: `opt_right_${Date.now()}`,
            label: 'Speak with them',
            action: { id: 'act_villager_chat', success: { log: 'You converse briefly.', trigger: 'CLOSE' } }
          },
          {
            id: `opt_left_${Date.now()}`,
            label: 'Move Along',
            action: { id: 'act_leave', success: { log: 'You step past.', trigger: 'CLOSE' } }
          }
        ]
      };
      setEvents([newEvent, ...loadedEvents]);
      setSelectedId(id);
    } else if (initialSelectedId && loadedEvents.some(e => e.id === initialSelectedId)) {
      setSelectedId(initialSelectedId);
    } else if (loadedEvents.length > 0) {
      setSelectedId(loadedEvents[0].id);
    }
  }, [initialSelectedId]);

  const handleSave = () => {
    modService.saveAllEvents(events, deletedIds);
    actions.reloadMods();
    showToast('Saved all card events & swipe options!');
  };

  const createNew = () => {
    const id = `evt_${Date.now()}`;
    const newEvent: EventDefinition = {
      id,
      priority: 20,
      title: 'New Card Event',
      description: 'An encounter unfolds before you.',
      conditions: [],
      options: [
        {
          id: `opt_${Date.now()}_1`,
          label: 'Accept / Engage',
          action: { id: 'act_leave', success: { log: 'You engage.', trigger: 'CLOSE' } }
        },
        {
          id: `opt_${Date.now()}_2`,
          label: 'Step Aside',
          action: { id: 'act_leave', success: { log: 'You move on.', trigger: 'CLOSE' } }
        }
      ]
    };
    setEvents(prev => [newEvent, ...prev]);
    setSelectedId(id);
    showToast('Created new event — configure conditions and card options, then click Save.');
  };

  const deleteEvent = (id: string) => {
    const target = events.find(e => e.id === id);
    const nextEvents = events.filter(e => e.id !== id);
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
    setEvents(prev => prev.map(e => (e.id === selectedId ? { ...e, ...updates } : e)));
  };

  const selectedEvent = events.find(e => e.id === selectedId);

  const addCondition = () => {
    if (!selectedEvent) return;
    const newCond: Condition = { type: 'AGENT_ROLE', value: 'MERCHANT' };
    updateSelected({ conditions: [...selectedEvent.conditions, newCond] });
  };

  const removeCondition = (idx: number) => {
    if (!selectedEvent) return;
    const newConds = [...selectedEvent.conditions];
    newConds.splice(idx, 1);
    updateSelected({ conditions: newConds });
  };

  const updateCondition = (idx: number, field: keyof Condition, val: any) => {
    if (!selectedEvent) return;
    const newConds = [...selectedEvent.conditions];
    newConds[idx] = { ...newConds[idx], [field]: val };
    updateSelected({ conditions: newConds });
  };

  const addOption = () => {
    if (!selectedEvent) return;
    if (selectedEvent.options.length >= 4) {
      showToast('Each card supports at most 4 directional swipe options.');
      return;
    }
    const newOpt: EventOption = {
      id: `opt_${Date.now()}`,
      label: 'New Card Option',
      action: { id: 'act_leave', success: { log: 'You move on.', trigger: 'CLOSE' } }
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
    fields: { id?: string; trigger?: string; log?: string }
  ) => {
    if (!selectedEvent) return;
    const newOpts = [...selectedEvent.options];
    const currentAction = newOpts[idx].action || { id: 'act_leave', success: {} };
    let nextSuccess = { ...(currentAction.success || {}) };

    if (fields.id !== undefined && actionTemplates[fields.id]) {
      nextSuccess = {
        ...(actionTemplates[fields.id].success || {}),
        ...nextSuccess
      };
    }
    if (fields.trigger !== undefined) {
      nextSuccess.trigger = (fields.trigger || undefined) as any;
    }
    if (fields.log !== undefined) {
      nextSuccess.log = fields.log;
    }

    newOpts[idx] = {
      ...newOpts[idx],
      action: {
        ...currentAction,
        ...(fields.id !== undefined ? { id: fields.id } : {}),
        success: nextSuccess
      }
    };
    updateSelected({ options: newOpts });
  };

  return (
    <div className="flex flex-col h-full bg-stone-950 text-stone-200 overflow-hidden">
      {/* Header */}
      <div className="p-3 md:p-4 border-b border-stone-800 bg-stone-900 flex flex-wrap justify-between items-center gap-2 shadow-lg z-10 shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 text-stone-400 hover:text-white bg-stone-800 px-3 py-1.5 rounded-lg border border-stone-700 text-xs font-bold uppercase transition-colors"
          >
            <ArrowLeft size={16} /> Back
          </button>
          <h2 className="text-base md:text-lg font-serif font-bold text-rpg-gold tracking-widest uppercase flex items-center gap-2">
            <Book size={18} /> Card Events & Swipe Options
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
            className="bg-stone-800 hover:bg-stone-700 text-amber-400 border border-amber-700/50 px-3 py-1.5 rounded-lg flex items-center gap-1.5 font-bold text-xs uppercase tracking-wider"
          >
            <Plus size={15} /> New Event
          </button>
          {selectedEvent && (
            <button
              type="button"
              onClick={() => deleteEvent(selectedEvent.id)}
              className="bg-red-950/70 hover:bg-red-900 text-red-300 border border-red-800/70 px-3 py-1.5 rounded-lg flex items-center gap-1.5 font-bold text-xs uppercase tracking-wider"
            >
              <Trash2 size={15} /> Remove Event
            </button>
          )}
          <button
            type="button"
            onClick={handleSave}
            className="bg-emerald-700 hover:bg-emerald-600 text-white px-4 py-1.5 rounded-lg flex items-center gap-1.5 font-bold text-xs uppercase tracking-wider shadow-lg transition-all"
          >
            <Save size={15} /> Save All
          </button>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {/* LEFT: LIST OF EXISTING EVENTS */}
        <div className="flex flex-col overflow-y-auto shrink-0 bg-stone-900 border-r border-stone-800 w-64 md:w-72">
          <div className="p-3 border-b border-stone-800 bg-stone-900 sticky top-0 z-10 flex gap-2">
            <input
              className="bg-stone-950 border border-stone-800 rounded-lg px-2.5 py-1.5 text-xs text-white w-full outline-none focus:border-rpg-gold"
              placeholder="Search events..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
            />
            <button
              type="button"
              onClick={createNew}
              className="bg-stone-800 hover:bg-stone-700 border border-stone-700 rounded-lg px-2.5 text-rpg-gold hover:text-white"
              title="Add New Event"
            >
              <Plus size={16} />
            </button>
          </div>
          <div className="p-2 space-y-1">
            {events
              .filter(
                e =>
                  e.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                  e.id.toLowerCase().includes(searchTerm.toLowerCase())
              )
              .sort((a, b) => b.priority - a.priority)
              .map(evt => (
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
                    <div className="text-[10px] text-stone-500 font-mono flex items-center gap-2">
                      <span>Prio: {evt.priority}</span>
                      <span>•</span>
                      <span>{evt.options.length} options</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={e => {
                      e.stopPropagation();
                      deleteEvent(evt.id);
                    }}
                    className="opacity-70 group-hover:opacity-100 p-1 text-stone-500 hover:text-red-400"
                    title="Remove event"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
          </div>
        </div>

        {/* RIGHT: EDITOR */}
        <div className="flex-1 bg-stone-950 flex flex-col overflow-hidden relative">
          {selectedEvent ? (
            <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6 pb-20">
              {/* BASICS */}
              <div className="bg-stone-900/60 p-4 md:p-5 rounded-xl border border-stone-800">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                  <div>
                    <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">
                      Event ID
                    </label>
                    <input
                      value={selectedEvent.id}
                      onChange={e => updateSelected({ id: e.target.value })}
                      className="w-full bg-stone-950 border border-stone-800 rounded p-2 text-xs font-mono text-stone-300"
                    />
                  </div>
                  <div>
                    <StatStepper
                      label="Priority (Higher matches first)"
                      value={selectedEvent.priority}
                      onChange={v => updateSelected({ priority: v })}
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
                    onChange={e => updateSelected({ title: e.target.value })}
                    className="w-full bg-stone-950 border border-stone-700 rounded p-2.5 text-sm font-bold text-white focus:border-rpg-gold outline-none"
                  />
                </div>
                <div className="mt-4">
                  <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">
                    Card Prompt / Description (supports {'{{target.name}}'} and {'{{location.name}}'})
                  </label>
                  <textarea
                    value={selectedEvent.description}
                    onChange={e => updateSelected({ description: e.target.value })}
                    className="w-full bg-stone-950 border border-stone-700 rounded p-2.5 text-sm text-stone-300 h-20 resize-none focus:border-rpg-gold outline-none"
                  />
                </div>
              </div>

              {/* CONDITIONS & CARD SWIPE OPTIONS */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Conditions (5 cols) */}
                <div className="lg:col-span-5 bg-stone-900/60 p-4 rounded-xl border border-stone-800 self-start">
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="text-xs font-bold text-stone-400 uppercase flex items-center gap-2">
                      <ShieldAlert size={16} className="text-rpg-gold" /> Trigger Conditions
                    </h3>
                    <button
                      type="button"
                      onClick={addCondition}
                      className="text-xs font-bold text-emerald-400 hover:text-emerald-300 flex items-center gap-1 bg-emerald-950/50 border border-emerald-800/60 px-2.5 py-1 rounded"
                    >
                      <Plus size={12} /> Add Condition
                    </button>
                  </div>
                  <div className="space-y-2">
                    {selectedEvent.conditions.map((c, idx) => (
                      <div
                        key={idx}
                        className="flex gap-2 items-center bg-stone-950 p-2 rounded-lg border border-stone-800"
                      >
                        <select
                          value={c.type}
                          onChange={e => updateCondition(idx, 'type', e.target.value)}
                          className="bg-stone-900 text-xs text-stone-200 border border-stone-700 rounded px-2 py-1.5 flex-1"
                        >
                          {CONDITION_TYPES.map(t => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                        <input
                          value={c.value}
                          onChange={e => updateCondition(idx, 'value', e.target.value)}
                          placeholder="Value (e.g. MERCHANT)"
                          className="bg-stone-900 text-xs text-amber-300 font-mono border border-stone-700 rounded px-2 py-1.5 w-32"
                        />
                        <button
                          type="button"
                          onClick={() => removeCondition(idx)}
                          className="text-stone-500 hover:text-red-400 p-1"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                    {selectedEvent.conditions.length === 0 && (
                      <div className="text-xs text-stone-500 italic p-2">
                        No conditions — acts as fallback if higher-priority events don't match.
                      </div>
                    )}
                  </div>
                </div>

                {/* Card Options (7 cols) */}
                <div className="lg:col-span-7 bg-stone-900/60 p-4 rounded-xl border border-stone-800">
                  <div className="flex justify-between items-center mb-4">
                    <div>
                      <h3 className="text-xs font-bold text-stone-300 uppercase flex items-center gap-2">
                        <Zap size={16} className="text-rpg-gold" /> Card Swipe Options ({selectedEvent.options.length} / 4)
                      </h3>
                      <p className="text-[10px] text-stone-500 mt-0.5">
                        2 to 4 options per card — mapped in order to Left ←, Right →, Up ↑, and Down ↓ swipes
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={addOption}
                      className="text-xs font-bold text-emerald-400 hover:text-emerald-300 flex items-center gap-1 bg-emerald-950/50 border border-emerald-800/60 px-3 py-1.5 rounded-lg"
                    >
                      <Plus size={13} /> Add Card Option
                    </button>
                  </div>

                  <div className="space-y-3">
                    {selectedEvent.options.map((opt, idx) => {
                      const badge = SWIPE_DIRECTION_BADGES[idx] || {
                        label: `Option #${idx + 1}`,
                        color: 'text-stone-400 border-stone-700 bg-stone-900'
                      };
                      const resolvedTrigger =
                        opt.action?.success?.trigger ||
                        actionTemplates[opt.action?.id]?.success?.trigger ||
                        '';
                      const resolvedLog =
                        opt.action?.success?.log ||
                        actionTemplates[opt.action?.id]?.success?.log ||
                        '';

                      return (
                        <div
                          key={opt.id || idx}
                          className="bg-stone-950 p-3.5 rounded-xl border border-stone-800 flex flex-col gap-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${badge.color}`}
                            >
                              {badge.label}
                            </span>
                            <button
                              type="button"
                              onClick={() => removeOption(idx)}
                              className="text-stone-500 hover:text-red-400 text-xs flex items-center gap-1"
                            >
                              <Trash2 size={13} /> Remove Option
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">
                                Swipe Label
                              </label>
                              <input
                                value={opt.label}
                                onChange={e => updateOption(idx, { label: e.target.value })}
                                className="w-full bg-stone-900 text-xs font-bold text-white border border-stone-700 rounded px-2.5 py-1.5"
                                placeholder="e.g. Trade Goods"
                              />
                            </div>

                            <div>
                              <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">
                                Action Template ID
                              </label>
                              <select
                                value={opt.action?.id || ''}
                                onChange={e => updateOptionAction(idx, { id: e.target.value })}
                                className="w-full bg-stone-900 text-xs text-amber-300 font-mono border border-stone-700 rounded px-2.5 py-1.5"
                              >
                                {!actionTemplates[opt.action?.id] && (
                                  <option value={opt.action?.id}>{opt.action?.id}</option>
                                )}
                                {Object.keys(actionTemplates).map(actId => (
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
                                onChange={e => updateOptionAction(idx, { trigger: e.target.value })}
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
                                Chronicle Log Message
                              </label>
                              <input
                                value={resolvedLog}
                                onChange={e => updateOptionAction(idx, { log: e.target.value })}
                                className="w-full bg-stone-900 text-xs text-stone-300 border border-stone-700 rounded px-2.5 py-1.5"
                                placeholder="e.g. You draw your weapon!"
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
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
