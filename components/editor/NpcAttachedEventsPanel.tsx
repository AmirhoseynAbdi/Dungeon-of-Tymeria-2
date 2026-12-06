import React, { useState } from 'react';
import {
  ActionDefinition,
  EventDefinition,
  EventOption,
  FactionDefinition,
  NarrativeScene,
  NpcAttachedEvent,
  NpcAttachedEventMode,
} from '../../types';
import { createNpcAttachedEvent } from '../../services/npcEventService';
import { ConditionListEditor } from './shared/VariableRuleBuilder';
import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Layers,
  Link2,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';

export interface NpcAttachedEventsPanelProps {
  attachedEvents: NpcAttachedEvent[];
  attachedOptions: EventOption[];
  onChangeAttachedEvents: (next: NpcAttachedEvent[]) => void;
  onChangeAttachedOptions: (next: EventOption[]) => void;
  eventsList: EventDefinition[];
  actionsMap: Record<string, ActionDefinition>;
  factions: FactionDefinition[];
  narratives: NarrativeScene[];
}

const SLOT_ARROWS: Record<string, string> = {
  LEFT: '←',
  RIGHT: '→',
  UP: '↑',
  DOWN: '↓',
};

export const NpcAttachedEventsPanel: React.FC<NpcAttachedEventsPanelProps> = ({
  attachedEvents,
  attachedOptions,
  onChangeAttachedEvents,
  onChangeAttachedOptions,
  eventsList,
  actionsMap,
  factions,
}) => {
  const [expandedEvents, setExpandedEvents] = useState<Record<string, boolean>>({});

  const handleAttachEvent = () => {
    const usedIds = new Set(attachedEvents.map((e) => e.eventId));
    const preferred = eventsList.find((evt) => !usedIds.has(evt.id)) || eventsList[0];
    const eventId = preferred ? preferred.id : '';
    const nextEntry = createNpcAttachedEvent(
      eventId,
      attachedEvents.length,
      attachedEvents.length === 0 ? 'OVERRIDE' : 'MERGE_OPTIONS'
    );
    onChangeAttachedEvents([...attachedEvents, nextEntry]);
    setExpandedEvents((prev) => ({ ...prev, [nextEntry.id]: true }));
  };

  const updateAttachedEvent = (idx: number, patch: Partial<NpcAttachedEvent>) => {
    const next = [...attachedEvents];
    next[idx] = { ...next[idx], ...patch };
    onChangeAttachedEvents(next);
  };

  const removeAttachedEvent = (idx: number) => {
    const next = [...attachedEvents];
    next.splice(idx, 1);
    onChangeAttachedEvents(next);
  };

  const removeLegacyDirectOption = (idx: number) => {
    const next = [...attachedOptions];
    next.splice(idx, 1);
    onChangeAttachedOptions(next);
  };

  return (
    <section
      data-testid="npc-attached-events-section"
      className="bg-stone-900/70 p-4 md:p-6 rounded-2xl space-y-5"
    >
      {/* HEADER */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-stone-800/70">
        <div className="flex items-start gap-2.5">
          <div className="p-2 rounded-xl bg-amber-500/10 text-rpg-gold shrink-0 mt-0.5">
            <Link2 size={18} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-rpg-gold font-serif font-bold tracking-wider uppercase text-sm">
                Attach Event to NPC
              </h3>
              <span className="text-[11px] font-mono text-stone-400 bg-stone-950/80 px-2 py-0.5 rounded-md">
                {attachedEvents.length} attached template{attachedEvents.length === 1 ? '' : 's'}
              </span>
            </div>
            <p className="text-xs text-stone-400 mt-1 max-w-2xl leading-relaxed">
              Attach multiple <strong>Action Templates</strong> to this NPC and control each with any conditions (NPC variables, player stats, story flags, items, faction standing, location or world variables).
            </p>
          </div>
        </div>

        <button
          type="button"
          data-testid="attach-event-to-npc-btn"
          onClick={handleAttachEvent}
          disabled={eventsList.length === 0}
          className="px-3.5 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 disabled:opacity-40 text-amber-200 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
        >
          <Plus size={14} /> Attach Event to NPC
        </button>
      </div>

      {/* ATTACHED ACTION TEMPLATES LIST */}
      <div className="space-y-3">
        {attachedEvents.length === 0 ? (
          <div className="bg-stone-950/60 rounded-xl p-4 text-xs text-stone-400 flex flex-wrap items-center justify-between gap-3">
            <span>
              No Action Templates attached yet. This NPC currently uses default role-based fallback matching.
            </span>
            <button
              type="button"
              onClick={handleAttachEvent}
              disabled={eventsList.length === 0}
              className="text-xs font-bold text-amber-300 hover:text-amber-200 flex items-center gap-1 cursor-pointer"
            >
              <Plus size={13} /> Attach your first template
            </button>
          </div>
        ) : (
          attachedEvents.map((entry, idx) => {
            const linkedDef = eventsList.find((e) => e.id === entry.eventId);
            const isEnabled = entry.enabled !== false;
            const isExpanded = expandedEvents[entry.id] ?? true;

            return (
              <div
                key={entry.id}
                data-testid={`attached-event-row-${idx}`}
                className={`rounded-xl p-4 space-y-3 transition-opacity ${
                  isEnabled
                    ? 'bg-stone-950/80 ring-1 ring-amber-500/15'
                    : 'bg-stone-950/40 opacity-65'
                }`}
              >
                {/* Row 1: Action Template Selector, Mode, Priority, Controls */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-end">
                  <div className="lg:col-span-5">
                    <label
                      htmlFor={`attached-event-select-${entry.id}`}
                      className="block text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1"
                    >
                      Action Template #{idx + 1}
                    </label>
                    <select
                      id={`attached-event-select-${entry.id}`}
                      data-testid={`attached-event-select-${idx}`}
                      value={entry.eventId}
                      onChange={(e) =>
                        updateAttachedEvent(idx, { eventId: e.target.value })
                      }
                      className="w-full bg-stone-900 rounded-lg px-2.5 py-2 text-xs text-amber-200 font-semibold outline-none focus:ring-1 focus:ring-amber-400/50"
                    >
                      {!linkedDef && entry.eventId && (
                        <option value={entry.eventId}>
                          Missing Template ({entry.eventId})
                        </option>
                      )}
                      {eventsList.map((evt) => (
                        <option key={evt.id} value={evt.id}>
                          {evt.title} ({evt.options.length} action
                          {evt.options.length === 1 ? '' : 's'})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="lg:col-span-3">
                    <label
                      htmlFor={`attached-event-mode-${entry.id}`}
                      className="block text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1"
                    >
                      Behavior
                    </label>
                    <select
                      id={`attached-event-mode-${entry.id}`}
                      data-testid={`attached-event-mode-${idx}`}
                      value={entry.mode}
                      onChange={(e) =>
                        updateAttachedEvent(idx, {
                          mode: e.target.value as NpcAttachedEventMode,
                        })
                      }
                      className="w-full bg-stone-900 rounded-lg px-2.5 py-2 text-xs text-sky-300 font-medium outline-none focus:ring-1 focus:ring-sky-400/50"
                    >
                      <option value="OVERRIDE">Swap Encounter &amp; Actions</option>
                      <option value="MERGE_OPTIONS">Add Actions to Card</option>
                    </select>
                  </div>

                  <div className="lg:col-span-2">
                    <label
                      htmlFor={`attached-event-priority-${entry.id}`}
                      className="block text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1"
                    >
                      Priority
                    </label>
                    <input
                      id={`attached-event-priority-${entry.id}`}
                      data-testid={`attached-event-priority-${idx}`}
                      type="number"
                      value={entry.priority}
                      onChange={(e) =>
                        updateAttachedEvent(idx, {
                          priority: parseInt(e.target.value, 10) || 0,
                        })
                      }
                      className="w-full bg-stone-900 rounded-lg px-2.5 py-2 text-xs font-mono text-white text-center outline-none focus:ring-1 focus:ring-amber-400/50"
                    />
                  </div>

                  <div className="lg:col-span-2 flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateAttachedEvent(idx, { enabled: !isEnabled })}
                      aria-label={
                        isEnabled
                          ? `Pause attached template ${idx + 1}`
                          : `Enable attached template ${idx + 1}`
                      }
                      title={isEnabled ? 'Enabled (click to pause)' : 'Paused (click to enable)'}
                      className={`p-2 rounded-lg transition-colors cursor-pointer ${
                        isEnabled
                          ? 'bg-emerald-950/60 text-emerald-300 hover:bg-emerald-900/60'
                          : 'bg-stone-900 text-stone-500 hover:text-stone-300'
                      }`}
                    >
                      {isEnabled ? <Eye size={14} /> : <EyeOff size={14} />}
                    </button>
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      aria-label={
                        isExpanded
                          ? `Collapse conditions for attached template ${idx + 1}`
                          : `Expand conditions for attached template ${idx + 1}`
                      }
                      onClick={() =>
                        setExpandedEvents((prev) => ({
                          ...prev,
                          [entry.id]: !isExpanded,
                        }))
                      }
                      className="p-2 rounded-lg bg-stone-900 text-stone-300 hover:text-white transition-colors cursor-pointer"
                    >
                      {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove attached template ${idx + 1}`}
                      onClick={() => removeAttachedEvent(idx)}
                      className="p-2 rounded-lg bg-stone-900 text-stone-500 hover:text-red-400 transition-colors cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {/* Live Preview of Directional Card Actions Provided by this Template */}
                {linkedDef && (
                  <div className="bg-stone-900/60 rounded-lg px-3 py-2 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="text-stone-400 truncate">{linkedDef.description}</span>
                      <span className="text-[10px] font-mono text-stone-500 shrink-0">
                        {entry.conditions.length === 0
                          ? 'Always active'
                          : `${entry.conditions.length} condition${entry.conditions.length === 1 ? '' : 's'}`}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 mr-1">
                        Directions:
                      </span>
                      {linkedDef.options.length === 0 ? (
                        <span className="text-[11px] text-stone-500 italic">
                          No actions configured in this template
                        </span>
                      ) : (
                        linkedDef.options.map((opt, optIdx) => {
                          const slotKey =
                            opt.slot || (['LEFT', 'RIGHT', 'UP', 'DOWN'][optIdx % 4] as string);
                          const arrow = SLOT_ARROWS[slotKey] || '•';
                          const linkedAction = opt.action?.id
                            ? actionsMap[opt.action.id]
                            : undefined;
                          const displayLabel =
                            opt.label?.trim() || linkedAction?.label || opt.action?.id || 'Action';
                          return (
                            <span
                              key={opt.id || optIdx}
                              className="inline-flex items-center gap-1 text-[11px] bg-stone-950/90 text-stone-200 px-2 py-0.5 rounded-md"
                            >
                              <span className="text-[10px] font-mono text-amber-400 font-bold">
                                {arrow}
                              </span>
                              <span>{displayLabel}</span>
                            </span>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}

                {/* Conditions Controlling When This Attached Template Activates */}
                {isExpanded && (
                  <div className="pt-1">
                    <ConditionListEditor
                      conditions={entry.conditions}
                      onChange={(nextConds) =>
                        updateAttachedEvent(idx, { conditions: nextConds })
                      }
                      addButtonLabel="Add Condition"
                      emptyText="No conditions — always active on this NPC (higher priority wins if multiple Swap Encounter templates match)."
                      compact
                      factions={factions}
                      testIdPrefix={`attached-event-conds-${idx}`}
                    />
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* COMPACT LEGACY CLEANUP SECTION (ONLY SHOWN IF OLD DIRECT OPTIONS ALREADY EXIST ON THIS NPC) */}
      {attachedOptions.length > 0 && (
        <div className="pt-3 border-t border-stone-800/70 space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
            Legacy Direct Options ({attachedOptions.length})
          </div>
          <div className="space-y-1.5">
            {attachedOptions.map((opt, idx) => (
              <div
                key={opt.id || idx}
                className="flex items-center justify-between gap-2 bg-stone-950/60 rounded-lg px-3 py-2 text-xs text-stone-300"
              >
                <div className="flex items-center gap-2 min-w-0">
                  {opt.slot && (
                    <span className="text-[10px] font-mono text-amber-400">
                      {SLOT_ARROWS[opt.slot] || opt.slot}
                    </span>
                  )}
                  <span className="truncate font-medium">{opt.label}</span>
                  {opt.action?.id && (
                    <span className="text-[10px] font-mono text-stone-500">({opt.action.id})</span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => removeLegacyDirectOption(idx)}
                  aria-label={`Remove legacy option ${opt.label || idx + 1}`}
                  className="text-stone-500 hover:text-red-400 p-1 cursor-pointer shrink-0"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Subtle legend */}
      <div className="flex flex-wrap items-center gap-3 text-[11px] text-stone-500 pt-1">
        <span className="inline-flex items-center gap-1">
          <Layers size={12} className="text-amber-400/80" />
          <strong>Swap Encounter</strong> replaces the NPC&rsquo;s encounter with the highest-priority matching Action Template.
        </span>
        <span className="inline-flex items-center gap-1">
          <Sparkles size={12} className="text-emerald-400/80" />
          <strong>Add Actions</strong> merges directional actions from all matching Action Templates onto the card.
        </span>
      </div>
    </section>
  );
};
