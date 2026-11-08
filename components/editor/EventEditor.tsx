
import React, { useState, useEffect } from 'react';
import { EventDefinition, Condition, EventOption } from '../../types';
import { EVENT_DEFINITIONS } from '../../static/eventData';
import { StatStepper } from './shared/StatStepper';
import { Save, ArrowLeft, Book, Plus, Trash2, ShieldAlert, Zap } from 'lucide-react';

interface EventEditorProps {
  onBack: () => void;
}

const CONDITION_TYPES = [
    'AGENT_TYPE', 'AGENT_ROLE', 'HAS_FACTION', 'MIN_POWER', 'MAX_POWER', 
    'MIN_LOCATION_BLIGHT', 'MAX_LOCATION_BLIGHT', 
    'MIN_LOCATION_STABILITY', 'MAX_LOCATION_STABILITY', 
    'HAS_ITEM', 'HAS_QUEST'
];

export const EventEditor: React.FC<EventEditorProps> = ({ onBack }) => {
  const [events, setEvents] = useState<EventDefinition[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    let loaded = [...EVENT_DEFINITIONS];
    try {
        const stored = localStorage.getItem('dungeon_mods');
        if (stored) {
            const mods = JSON.parse(stored);
            if (mods.events) {
                // Merge strategies could vary, for now simply concat custom events
                // Or replacing static if ID matches? Let's assume appending/replacing if same ID.
                const modEvents = mods.events as EventDefinition[];
                modEvents.forEach(me => {
                    const idx = loaded.findIndex(e => e.id === me.id);
                    if (idx >= 0) loaded[idx] = me;
                    else loaded.push(me);
                });
            }
        }
    } catch (e) {
        console.error("Failed to load mods", e);
    }
    setEvents(loaded);
  }, []);

  const handleSave = () => {
      try {
          const existingData = localStorage.getItem('dungeon_mods');
          const mods = existingData ? JSON.parse(existingData) : {};
          // Only save modified/custom events to avoid bloating storage with default static data?
          // For simplicity in this editor, we save ALL currently managed events to mods for persistence overrides.
          mods.events = events;
          localStorage.setItem('dungeon_mods', JSON.stringify(mods));
          alert("Events Saved!");
      } catch (e) {
          console.error(e);
          alert("Failed to save.");
      }
  };

  const createNew = () => {
      const id = `evt_${Date.now()}`;
      const newEvent: EventDefinition = {
          id,
          priority: 10,
          title: 'New Event',
          description: 'Something happens.',
          conditions: [],
          options: []
      };
      setEvents(prev => [newEvent, ...prev]);
      setSelectedId(id);
  };

  const deleteEvent = (id: string) => {
      if (!confirm("Delete event?")) return;
      setEvents(prev => prev.filter(e => e.id !== id));
      if (selectedId === id) setSelectedId(null);
  };

  const updateSelected = (updates: Partial<EventDefinition>) => {
      if (!selectedId) return;
      setEvents(prev => prev.map(e => e.id === selectedId ? { ...e, ...updates } : e));
  };

  const selectedEvent = events.find(e => e.id === selectedId);

  // --- SUB COMPONENTS ---

  const ConditionList = () => {
      if (!selectedEvent) return null;

      const addCondition = () => {
          const newCond: Condition = { type: 'MIN_POWER', value: 1 };
          updateSelected({ conditions: [...selectedEvent.conditions, newCond] });
      };

      const removeCondition = (idx: number) => {
          const newConds = [...selectedEvent.conditions];
          newConds.splice(idx, 1);
          updateSelected({ conditions: newConds });
      };

      const updateCondition = (idx: number, field: keyof Condition, val: any) => {
          const newConds = [...selectedEvent.conditions];
          newConds[idx] = { ...newConds[idx], [field]: val };
          updateSelected({ conditions: newConds });
      };

      return (
          <div className="bg-stone-900/50 p-4 rounded-xl border border-stone-800">
              <div className="flex justify-between items-center mb-4">
                  <h3 className="text-xs font-bold text-stone-500 uppercase flex items-center gap-2"><ShieldAlert size={16} /> Conditions</h3>
                  <button onClick={addCondition} className="text-xs text-green-400 hover:text-green-300 flex items-center gap-1"><Plus size={12}/> Add</button>
              </div>
              <div className="space-y-2">
                  {selectedEvent.conditions.map((c, idx) => (
                      <div key={idx} className="flex gap-2 items-center bg-stone-900 p-2 rounded border border-stone-700">
                          <select 
                            value={c.type} 
                            onChange={e => updateCondition(idx, 'type', e.target.value)}
                            className="bg-stone-800 text-xs text-stone-300 border border-stone-600 rounded px-2 py-1 flex-1"
                          >
                              {CONDITION_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                          </select>
                          <input 
                            value={c.value}
                            onChange={e => updateCondition(idx, 'value', e.target.value)} // Simple string/number handling
                            placeholder="Value"
                            className="bg-stone-800 text-xs text-white border border-stone-600 rounded px-2 py-1 w-24"
                          />
                          <button onClick={() => removeCondition(idx)} className="text-stone-500 hover:text-red-400"><Trash2 size={14}/></button>
                      </div>
                  ))}
                  {selectedEvent.conditions.length === 0 && <div className="text-[10px] text-stone-600 italic">Always triggers (if priority allows).</div>}
              </div>
          </div>
      );
  };

  const OptionList = () => {
      if (!selectedEvent) return null;

      const addOption = () => {
          const newOpt: EventOption = { 
              id: `opt_${Date.now()}`, 
              label: 'New Option', 
              action: { id: 'act_leave', success: { log: 'Leaves.', trigger: 'CLOSE' } } // simplified inline for now, ideally reference ID
          };
          updateSelected({ options: [...selectedEvent.options, newOpt] });
      };

      const removeOption = (idx: number) => {
          const newOpts = [...selectedEvent.options];
          newOpts.splice(idx, 1);
          updateSelected({ options: newOpts });
      };

      const updateOption = (idx: number, updates: Partial<EventOption>) => {
          const newOpts = [...selectedEvent.options];
          newOpts[idx] = { ...newOpts[idx], ...updates };
          updateSelected({ options: newOpts });
      };

      // Helper to update the action inside option specifically
      const updateOptionActionId = (idx: number, actionId: string) => {
          // We are storing the FULL definition in the option currently in data model
          // But editing typically references an ID. 
          // For this editor, let's allow typing the ACTION ID to link it (assuming action exists in ActionData/Templates)
          const newOpts = [...selectedEvent.options];
          // We preserve the structure but update ID - logic relies on ActionService finding it if defined, or using this inline definition
          newOpts[idx].action = { ...newOpts[idx].action, id: actionId }; 
          updateSelected({ options: newOpts });
      };

      return (
          <div className="bg-stone-900/50 p-4 rounded-xl border border-stone-800">
              <div className="flex justify-between items-center mb-4">
                  <h3 className="text-xs font-bold text-stone-500 uppercase flex items-center gap-2"><Zap size={16} /> Choices</h3>
                  <button onClick={addOption} className="text-xs text-green-400 hover:text-green-300 flex items-center gap-1"><Plus size={12}/> Add</button>
              </div>
              <div className="space-y-3">
                  {selectedEvent.options.map((opt, idx) => (
                      <div key={opt.id} className="bg-stone-900 p-3 rounded border border-stone-700 flex flex-col gap-2">
                          <div className="flex gap-2">
                              <input 
                                value={opt.label}
                                onChange={e => updateOption(idx, { label: e.target.value })}
                                className="flex-1 bg-stone-800 text-sm font-bold text-white border border-stone-600 rounded px-2 py-1"
                                placeholder="Label"
                              />
                              <button onClick={() => removeOption(idx)} className="text-stone-500 hover:text-red-400"><Trash2 size={14}/></button>
                          </div>
                          <div className="flex gap-2 items-center">
                              <span className="text-[10px] font-bold text-stone-500 uppercase">Action ID</span>
                              <input 
                                value={opt.action.id}
                                onChange={e => updateOptionActionId(idx, e.target.value)}
                                className="flex-1 bg-stone-950 text-xs text-blue-300 font-mono border border-stone-800 rounded px-2 py-1"
                                placeholder="act_something"
                              />
                          </div>
                          {/* Future: Add specific option conditions editor here */}
                      </div>
                  ))}
              </div>
          </div>
      );
  };

  return (
    <div className="flex flex-col h-full bg-stone-950 text-stone-200 overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b border-stone-800 bg-stone-900 flex justify-between items-center shadow-lg z-10 shrink-0">
        <button onClick={onBack} className="flex items-center gap-2 text-stone-400 hover:text-white transition-colors">
          <ArrowLeft size={18} /> Back
        </button>
        <h2 className="text-lg font-serif font-bold text-stone-200 tracking-widest uppercase flex items-center gap-2">
            <Book size={20} /> Narrative
        </h2>
        <button onClick={handleSave} className="bg-green-700 hover:bg-green-600 text-white px-4 py-2 rounded-lg flex items-center gap-2 font-bold text-xs uppercase tracking-wider shadow-lg transition-all"><Save size={16} /> Save</button>
      </div>

      <div className="flex-1 flex overflow-hidden">
          {/* LEFT: LIST */}
          <div className={`
              flex-col overflow-y-auto shrink-0 bg-stone-900 border-r border-stone-800
              w-full md:w-64
              ${selectedId ? 'hidden md:flex' : 'flex'}
          `}>
              <div className="p-3 border-b border-stone-800 bg-stone-900 sticky top-0 z-10 flex gap-2">
                  <input 
                    className="bg-stone-950 border border-stone-800 rounded px-2 py-1 text-xs text-white w-full" 
                    placeholder="Search..."
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                  />
                  <button onClick={createNew} className="bg-stone-800 hover:bg-stone-700 border border-stone-700 rounded px-2 text-stone-400 hover:text-white"><Plus size={16} /></button>
              </div>
              <div className="p-2 space-y-1">
                  {events
                    .filter(e => e.title.toLowerCase().includes(searchTerm.toLowerCase()) || e.id.includes(searchTerm))
                    .sort((a,b) => b.priority - a.priority)
                    .map(evt => (
                      <div 
                        key={evt.id} 
                        className={`group flex items-center justify-between p-2 rounded cursor-pointer transition-all ${selectedId === evt.id ? 'bg-stone-800 border border-stone-600 text-white' : 'text-stone-500 hover:bg-stone-800/50'}`}
                        onClick={() => setSelectedId(evt.id)}
                      >
                          <div className="min-w-0">
                              <div className="font-bold text-xs truncate">{evt.title}</div>
                              <div className="text-[9px] text-stone-600 font-mono">Prio: {evt.priority}</div>
                          </div>
                          <button onClick={(e) => { e.stopPropagation(); deleteEvent(evt.id); }} className="opacity-0 group-hover:opacity-100 hover:text-red-400"><Trash2 size={12}/></button>
                      </div>
                  ))}
              </div>
          </div>

          {/* RIGHT: EDITOR */}
          <div className={`
              flex-1 bg-stone-950 flex flex-col overflow-hidden relative
              ${!selectedId ? 'hidden md:flex' : 'flex'}
          `}>
              {selectedEvent ? (
                  <>
                    <div className="md:hidden p-2 border-b border-stone-800 bg-stone-900">
                        <button onClick={() => setSelectedId(null)} className="flex items-center gap-2 text-stone-400 text-xs font-bold uppercase">
                            <ArrowLeft size={16} /> Events
                        </button>
                    </div>

                    <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6">
                        
                        {/* BASICS */}
                        <div className="bg-stone-900/50 p-4 rounded-xl border border-stone-800">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                                <div>
                                    <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">ID</label>
                                    <input disabled value={selectedEvent.id} className="w-full bg-stone-950 border border-stone-800 rounded p-2 text-xs font-mono text-stone-600" />
                                </div>
                                <div>
                                    <StatStepper label="Priority" value={selectedEvent.priority} onChange={v => updateSelected({ priority: v })} min={0} max={1000} />
                                </div>
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">Title</label>
                                <input 
                                    value={selectedEvent.title} 
                                    onChange={e => updateSelected({ title: e.target.value })}
                                    className="w-full bg-stone-800 border border-stone-700 rounded p-2 text-sm font-bold text-white focus:border-stone-500 outline-none" 
                                />
                            </div>
                            <div className="mt-4">
                                <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">Description</label>
                                <textarea 
                                    value={selectedEvent.description} 
                                    onChange={e => updateSelected({ description: e.target.value })}
                                    className="w-full bg-stone-800 border border-stone-700 rounded p-2 text-sm text-stone-300 h-24 resize-none focus:border-stone-500 outline-none" 
                                />
                            </div>
                        </div>

                        {/* CONDITIONS & OPTIONS */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <ConditionList />
                            <OptionList />
                        </div>

                    </div>
                  </>
              ) : (
                  <div className="flex items-center justify-center h-full text-stone-600 font-bold uppercase text-xs tracking-widest flex-col gap-2">
                      <Book size={48} className="opacity-20" />
                      Select Event
                  </div>
              )}
          </div>
      </div>
    </div>
  );
};
