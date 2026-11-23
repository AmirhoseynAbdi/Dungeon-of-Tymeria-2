import React, { useState, useEffect } from 'react';
import {
  ActionDefinition,
  ActionOutcome,
  Agent,
  Attribute,
  FactionDefinition,
  ItemDefinition,
  StoryTreeNode,
  WorldNode,
} from '../../types';
import {
  Save,
  ArrowLeft,
  Trash2,
  Plus,
  Terminal,
  Copy,
  CheckCircle,
  XCircle,
  ShieldAlert,
  Zap,
  CheckCircle2
} from 'lucide-react';
import { modService } from '../../services/modService';
import { useGame } from '../../context/GameContext';
import { EffectListEditor } from './shared/VariableRuleBuilder';

interface ActionEditorProps {
  onBack: () => void;
  initialSelectedId?: string | null;
}

const ATTRIBUTES: Attribute[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

export const ActionEditor: React.FC<ActionEditorProps> = ({ onBack, initialSelectedId }) => {
  const { actions } = useGame();
  const [templates, setTemplates] = useState<Record<string, ActionDefinition>>({});
  const [agentsMap, setAgentsMap] = useState<Record<string, Agent>>({});
  const [worldNodesMap, setWorldNodesMap] = useState<Record<string, WorldNode>>({});
  const [factionsList, setFactionsList] = useState<FactionDefinition[]>([]);
  const [itemsMap, setItemsMap] = useState<Record<string, ItemDefinition>>({});
  const [storyNodesList, setStoryNodesList] = useState<StoryTreeNode[]>([]);
  const [deletedIds, setDeletedIds] = useState<string[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [outcomeTab, setOutcomeTab] = useState<'SUCCESS' | 'FAILURE'>('SUCCESS');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => {
      setStatusMsg(prev => (prev === msg ? null : prev));
    }, 3000);
  };

  useEffect(() => {
    const mods = modService.loadMods();
    const loaded = modService.getMergedActions(mods);
    setTemplates(loaded);
    setAgentsMap(modService.getAllAgentsAndMobs(mods));
    setWorldNodesMap(modService.getMergedWorldNodes(mods));
    setFactionsList(modService.getMergedFactions(mods));
    setItemsMap(modService.getMergedItems(mods));
    setStoryNodesList(modService.getMergedStoryNodes(mods));

    if (initialSelectedId === '__NEW__') {
      const id = `act_${Date.now()}`;
      const withNew = {
        ...loaded,
        [id]: { id, success: { log: 'Action resolved.', trigger: 'CLOSE' as const } }
      };
      setTemplates(withNew);
      setSelectedId(id);
    } else if (initialSelectedId && loaded[initialSelectedId]) {
      setSelectedId(initialSelectedId);
    } else {
      const firstId = Object.keys(loaded)[0] || null;
      setSelectedId(firstId);
    }
  }, [initialSelectedId]);

  const handleSave = () => {
    modService.saveAllActions(templates, deletedIds);
    actions.reloadMods();
    showToast('Saved all action templates!');
  };

  const createNew = () => {
    const id = `act_${Date.now()}`;
    setTemplates(prev => ({
      ...prev,
      [id]: { id, success: { log: 'Something happened.', trigger: 'CLOSE' } }
    }));
    setSelectedId(id);
    showToast('Created new action template.');
  };

  const deleteAction = (id: string) => {
    setTemplates(prev => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setDeletedIds(prev => [...prev, id]);
    modService.deleteAction(id);
    actions.reloadMods();
    if (selectedId === id) {
      const remaining = Object.keys(templates).filter(k => k !== id);
      setSelectedId(remaining[0] || null);
    }
    showToast(`Deleted action "${id}"`);
  };

  const duplicateAction = (id: string) => {
    const newId = `act_${Date.now()}`;
    setTemplates(prev => ({
      ...prev,
      [newId]: { ...prev[id], id: newId }
    }));
    setSelectedId(newId);
    showToast(`Duplicated "${id}" as "${newId}"`);
  };

  const updateSelected = (updates: Partial<ActionDefinition>) => {
    if (!selectedId) return;
    setTemplates(prev => ({
      ...prev,
      [selectedId]: { ...prev[selectedId], ...updates }
    }));
  };

  const OutcomeEditor = ({
    outcome,
    onChange
  }: {
    outcome: ActionOutcome;
    onChange: (o: ActionOutcome) => void;
  }) => {
    return (
      <div className="space-y-4">
        <div>
          <label className="block text-[10px] uppercase font-bold text-stone-500 mb-1">
            Log Message (supports {'{{target.name}}'}, {'{{target.variables.relation}}'})
          </label>
          <input
            value={outcome.log || ''}
            onChange={e => onChange({ ...outcome, log: e.target.value })}
            className="w-full bg-stone-900 border border-stone-800 rounded p-2 text-sm text-white"
            placeholder="e.g. You found a hidden path."
          />
        </div>

        <div>
          <label className="block text-[10px] uppercase font-bold text-stone-500 mb-1">
            Trigger UI
          </label>
          <select
            value={outcome.trigger || ''}
            onChange={e => onChange({ ...outcome, trigger: e.target.value as any })}
            className="w-full bg-stone-900 border border-stone-800 rounded p-2 text-xs text-blue-300 font-bold"
          >
            <option value="">None (Just Logic)</option>
            <option value="CLOSE">Close Event</option>
            <option value="COMBAT">Start Combat</option>
            <option value="TRADE">Open Trade</option>
            <option value="SIEGE">Start Siege</option>
            <option value="ALCHEMY">Open Alchemy</option>
            <option value="MAP">Open Map</option>
          </select>
        </div>

        <div>
          <label className="block text-[10px] uppercase font-bold text-amber-400/90 mb-1">
            Silent Next-Encounter NPC Dialogues (One line per row)
          </label>
          <textarea
            rows={2}
            value={(outcome.nextDialogues || []).join('\n')}
            onChange={e => {
              const raw = e.target.value;
              const lines = raw.trim() ? raw.split('\n') : undefined;
              onChange({ ...outcome, nextDialogues: lines });
            }}
            className="w-full bg-stone-900 border border-stone-800 rounded p-2 text-xs text-stone-200 font-serif"
            placeholder="Optional: updates the NPC's dialogue lines for the next time the player meets them (hidden from outcome card)."
          />
        </div>

        <div className="border-t border-stone-800 pt-3">
          <EffectListEditor
            effects={outcome.effects || []}
            onChange={(nextEffects) => onChange({ ...outcome, effects: nextEffects })}
            agents={agentsMap}
            worldNodes={worldNodesMap}
            factions={factionsList}
            items={itemsMap}
            storyNodes={storyNodesList}
            testIdPrefix="action-outcome-effects"
          />
        </div>
      </div>
    );
  };

  const selectedAction = selectedId ? templates[selectedId] : null;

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
            <Terminal size={18} /> Action Templates Manager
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
            <Plus size={15} /> New Action
          </button>
          {selectedAction && (
            <button
              type="button"
              onClick={() => deleteAction(selectedAction.id)}
              className="bg-red-950/70 hover:bg-red-900 text-red-300 border border-red-800/70 px-3 py-1.5 rounded-lg flex items-center gap-1.5 font-bold text-xs uppercase tracking-wider"
            >
              <Trash2 size={15} /> Remove
            </button>
          )}
          <button
            type="button"
            onClick={handleSave}
            className="bg-emerald-700 hover:bg-emerald-600 text-white px-4 py-1.5 rounded-lg flex items-center gap-1.5 font-bold text-xs uppercase tracking-wider shadow-lg transition-all"
          >
            <Save size={15} /> Save Actions
          </button>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {/* LEFT: LIST */}
        <div className="flex flex-col overflow-y-auto shrink-0 bg-stone-900 border-r border-stone-800 w-64 md:w-72">
          <div className="p-3 border-b border-stone-800 bg-stone-900 sticky top-0 z-10 flex gap-2">
            <input
              className="bg-stone-950 border border-stone-800 rounded-lg px-2.5 py-1.5 text-xs text-white w-full outline-none focus:border-rpg-gold"
              placeholder="Search actions..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
            />
            <button
              type="button"
              onClick={createNew}
              className="bg-stone-800 hover:bg-stone-700 border border-stone-700 rounded-lg px-2.5 text-rpg-gold hover:text-white"
            >
              <Plus size={16} />
            </button>
          </div>
          <div className="p-2 space-y-1">
            {Object.entries(templates)
              .filter(([id]) => id.toLowerCase().includes(searchTerm.toLowerCase()))
              .map(([id, act]: [string, ActionDefinition]) => (
                <div
                  key={id}
                  className={`group flex items-center justify-between p-2.5 rounded-lg cursor-pointer transition-all border ${
                    selectedId === id
                      ? 'bg-stone-800 border-rpg-gold/60 text-white'
                      : 'border-transparent text-stone-400 hover:bg-stone-800/50 hover:text-stone-200'
                  }`}
                  onClick={() => setSelectedId(id)}
                >
                  <div className="min-w-0">
                    <div className="font-bold text-xs truncate font-mono">{id}</div>
                    {act.isCheck && (
                      <div className="text-[9px] text-yellow-500 flex gap-1 items-center">
                        <Zap size={8} /> {act.checkAttribute} Check
                      </div>
                    )}
                  </div>
                  <div className="flex gap-1.5 opacity-75 group-hover:opacity-100 transition-opacity">
                    <button
                      type="button"
                      onClick={e => {
                        e.stopPropagation();
                        duplicateAction(id);
                      }}
                      className="hover:text-blue-400"
                      title="Duplicate action"
                    >
                      <Copy size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={e => {
                        e.stopPropagation();
                        deleteAction(id);
                      }}
                      className="hover:text-red-400"
                      title="Delete action"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              ))}
          </div>
        </div>

        {/* RIGHT: EDITOR */}
        <div className="flex-1 bg-stone-950 flex flex-col overflow-hidden relative">
          {selectedAction ? (
            <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6">
              {/* CONFIG */}
              <div className="bg-stone-900/60 p-4 rounded-xl border border-stone-800">
                <h3 className="text-xs font-bold text-stone-400 uppercase mb-4 flex items-center gap-2">
                  <ShieldAlert size={16} className="text-rpg-gold" /> Configuration
                </h3>
                <div className="grid grid-cols-2 gap-4 mb-4">
                  <div>
                    <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">
                      ID
                    </label>
                    <input
                      disabled
                      value={selectedAction.id}
                      className="w-full bg-stone-950 border border-stone-800 rounded p-2 text-xs font-mono text-stone-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">
                      Next Action ID
                    </label>
                    <input
                      value={selectedAction.nextActionId || ''}
                      onChange={e => updateSelected({ nextActionId: e.target.value })}
                      className="w-full bg-stone-950 border border-stone-800 rounded p-2 text-xs font-mono text-blue-300"
                      placeholder="Optional"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-4 mb-4 border-t border-stone-800 pt-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedAction.isCheck || false}
                      onChange={e => updateSelected({ isCheck: e.target.checked })}
                      className="w-4 h-4 rounded bg-stone-800 border-stone-600"
                    />
                    <span className="text-xs font-bold uppercase text-stone-300">
                      Skill Check?
                    </span>
                  </label>
                  {selectedAction.isCheck && (
                    <div className="flex gap-2">
                      <select
                        value={selectedAction.checkAttribute || 'str'}
                        onChange={e =>
                          updateSelected({ checkAttribute: e.target.value as Attribute })
                        }
                        className="bg-stone-950 border border-stone-700 rounded px-2 py-1 text-xs text-stone-300 uppercase"
                      >
                        {ATTRIBUTES.map(a => (
                          <option key={a} value={a}>
                            {a}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        placeholder="DC"
                        value={selectedAction.difficultyClass || 10}
                        onChange={e =>
                          updateSelected({ difficultyClass: parseInt(e.target.value) || 10 })
                        }
                        className="w-16 bg-stone-950 border border-stone-700 rounded px-2 py-1 text-xs text-white text-center"
                      />
                    </div>
                  )}
                </div>

                <div className="flex gap-4">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] uppercase font-bold text-stone-500">
                      Gold Cost
                    </span>
                    <input
                      type="number"
                      value={selectedAction.reqGold || 0}
                      onChange={e => updateSelected({ reqGold: parseInt(e.target.value) || 0 })}
                      className="w-20 bg-stone-950 border border-stone-800 rounded px-2 py-1 text-xs text-yellow-500"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] uppercase font-bold text-stone-500">
                      Req Item
                    </span>
                    <input
                      value={selectedAction.reqItemId || ''}
                      onChange={e => updateSelected({ reqItemId: e.target.value })}
                      className="w-32 bg-stone-950 border border-stone-800 rounded px-2 py-1 text-xs text-stone-400 font-mono"
                      placeholder="item_id"
                    />
                  </div>
                </div>
              </div>

              {/* OUTCOMES */}
              <div className="bg-stone-900/60 p-4 rounded-xl border border-stone-800 flex-1">
                <div className="flex gap-2 mb-4 border-b border-stone-800 pb-2">
                  <button
                    type="button"
                    onClick={() => setOutcomeTab('SUCCESS')}
                    className={`px-3 py-1 text-xs font-bold uppercase rounded-t flex items-center gap-2 ${
                      outcomeTab === 'SUCCESS'
                        ? 'text-green-400 border-b-2 border-green-500'
                        : 'text-stone-500'
                    }`}
                  >
                    <CheckCircle size={14} /> Success
                  </button>
                  {selectedAction.isCheck && (
                    <button
                      type="button"
                      onClick={() => setOutcomeTab('FAILURE')}
                      className={`px-3 py-1 text-xs font-bold uppercase rounded-t flex items-center gap-2 ${
                        outcomeTab === 'FAILURE'
                          ? 'text-red-400 border-b-2 border-red-500'
                          : 'text-stone-500'
                      }`}
                    >
                      <XCircle size={14} /> Failure
                    </button>
                  )}
                </div>

                {outcomeTab === 'SUCCESS' ? (
                  <OutcomeEditor
                    outcome={selectedAction.success || {}}
                    onChange={o => updateSelected({ success: o })}
                  />
                ) : (
                  <OutcomeEditor
                    outcome={selectedAction.failure || {}}
                    onChange={o => updateSelected({ failure: o })}
                  />
                )}
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-center h-full text-stone-600 font-bold uppercase text-xs tracking-widest flex-col gap-2">
              <Terminal size={48} className="opacity-20" />
              Select Action
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
