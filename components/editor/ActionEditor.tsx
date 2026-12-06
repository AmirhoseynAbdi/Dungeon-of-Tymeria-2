import React, { useState, useEffect } from 'react';
import {
  ActionDefinition,
  ActionOutcome,
  Agent,
  Attribute,
  CustomAudioAsset,
  FactionDefinition,
  ItemDefinition,
  NarrativeScene,
  QuestDefinition,
  SkillCheckAltMode,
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
  CheckCircle2,
  Sparkles,
  Flame,
  Dices,
  SlidersHorizontal,
  FileText,
} from 'lucide-react';
import { modService } from '../../services/modService';
import { hasConfiguredOutcome } from '../../services/actionService';
import { renameRecordKey } from '../../services/editorInputService';
import { useGame } from '../../context/GameContext';
import { EffectListEditor } from './shared/VariableRuleBuilder';
import { CombatOutcomesSection } from './shared/UniversalEffectEditors';

interface ActionEditorProps {
  onBack: () => void;
  initialSelectedId?: string | null;
}

const ATTRIBUTES: Attribute[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

type OutcomeTabKey = 'SUCCESS' | 'SUCCESS_ALT' | 'FAILURE' | 'FAILURE_ALT';

interface OutcomeEditorProps {
  outcome: ActionOutcome;
  onChange: (o: ActionOutcome) => void;
  testIdPrefix: string;
  titlePlaceholder: string;
  logPlaceholder: string;
  agentsMap: Record<string, Agent>;
  worldNodesMap: Record<string, WorldNode>;
  factionsList: FactionDefinition[];
  itemsMap: Record<string, ItemDefinition>;
  storyNodesList: StoryTreeNode[];
  actionsMap: Record<string, ActionDefinition>;
  narrativesList: NarrativeScene[];
  questsList: QuestDefinition[];
  customAudioList: CustomAudioAsset[];
}

const OutcomeEditor: React.FC<OutcomeEditorProps> = ({
  outcome,
  onChange,
  testIdPrefix,
  titlePlaceholder,
  logPlaceholder,
  agentsMap,
  worldNodesMap,
  factionsList,
  itemsMap,
  storyNodesList,
  actionsMap,
  narrativesList,
  questsList,
  customAudioList,
}) => {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-5">
          <label className="block text-[10px] uppercase font-bold text-amber-400/90 mb-1">
            Outcome Title (Shown on Result Card)
          </label>
          <input
            data-testid={`${testIdPrefix}-title`}
            value={outcome.title || ''}
            onChange={e => onChange({ ...outcome, title: e.target.value })}
            className="w-full bg-stone-900 border border-stone-800 rounded p-2 text-sm text-amber-200 font-semibold"
            placeholder={titlePlaceholder}
          />
        </div>

        <div className="md:col-span-4">
          <label className="block text-[10px] uppercase font-bold text-stone-500 mb-1">
            Trigger UI
          </label>
          <select
            data-testid={`${testIdPrefix}-trigger`}
            value={outcome.trigger || ''}
            onChange={e => {
              const nextTrigger = (e.target.value || undefined) as any;
              onChange({
                ...outcome,
                trigger: nextTrigger,
                ...(nextTrigger === 'CUTSCENE' && !outcome.cutsceneId && narrativesList[0]
                  ? { cutsceneId: narrativesList[0].id }
                  : {}),
              });
            }}
            className="w-full bg-stone-900 border border-stone-800 rounded p-2 text-xs text-blue-300 font-bold"
          >
            <option value="">None (Just Logic)</option>
            <option value="CLOSE">Close Event (Show Outcome Card)</option>
            <option value="CUTSCENE">Trigger Cutscene</option>
            <option value="COMBAT">Start Combat</option>
            <option value="TRADE">Open Trade</option>
            <option value="SIEGE">Start Siege</option>
            <option value="DEFEND">Defend Settlement (Combat)</option>
            <option value="ALCHEMY">Open Alchemy</option>
            <option value="MAP">Open Map</option>
          </select>
        </div>

        <div className="md:col-span-3">
          <label className="block text-[10px] uppercase font-bold text-purple-300 mb-1">
            Play Cutscene
          </label>
          <select
            data-testid={`${testIdPrefix}-cutscene`}
            value={outcome.cutsceneId || ''}
            onChange={e => onChange({ ...outcome, cutsceneId: e.target.value || undefined })}
            className="w-full bg-stone-900 border border-stone-800 rounded p-2 text-xs text-purple-200"
          >
            <option value="">None</option>
            {narrativesList.map((scene) => (
              <option key={scene.id} value={scene.id}>
                {scene.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="block text-[10px] uppercase font-bold text-stone-500 mb-1">
          Log Message (supports {'{{target.name}}'}, {'{{target.variables.relation}}'})
        </label>
        <input
          data-testid={`${testIdPrefix}-log`}
          value={outcome.log || ''}
          onChange={e => onChange({ ...outcome, log: e.target.value })}
          className="w-full bg-stone-900 border border-stone-800 rounded p-2 text-sm text-white"
          placeholder={logPlaceholder}
        />
      </div>

      {/* Outcome Card Display Mode: Systemic Auto vs Designer Custom Text */}
      <div className="p-3 rounded-xl bg-stone-950/80 border border-stone-800 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-[10px] uppercase font-bold text-amber-300/90 tracking-wider">
              Outcome Card Summary Mode
            </div>
            <p className="text-[11px] text-stone-400 mt-0.5">
              Choose whether the outcome card lists automatic stat/item modules or your own custom text.
            </p>
          </div>
          <div className="inline-flex rounded-lg bg-stone-900 p-0.5 border border-stone-700/80">
            <button
              type="button"
              data-testid={`${testIdPrefix}-display-mode-auto`}
              onClick={() => onChange({ ...outcome, outcomeDisplayMode: 'AUTO' })}
              className={`px-2.5 py-1.5 rounded-md text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer ${
                (outcome.outcomeDisplayMode || 'AUTO') === 'AUTO'
                  ? 'bg-emerald-900/80 text-emerald-200 border border-emerald-500/60'
                  : 'text-stone-400 hover:text-stone-200 border border-transparent'
              }`}
            >
              <SlidersHorizontal size={12} /> Systemic Auto
            </button>
            <button
              type="button"
              data-testid={`${testIdPrefix}-display-mode-custom`}
              onClick={() => onChange({ ...outcome, outcomeDisplayMode: 'CUSTOM' })}
              className={`px-2.5 py-1.5 rounded-md text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer ${
                outcome.outcomeDisplayMode === 'CUSTOM'
                  ? 'bg-amber-900/80 text-amber-200 border border-amber-500/70'
                  : 'text-stone-400 hover:text-stone-200 border border-transparent'
              }`}
            >
              <FileText size={12} /> Custom Text
            </button>
          </div>
        </div>

        {outcome.outcomeDisplayMode === 'CUSTOM' ? (
          <div className="space-y-1">
            <label className="block text-[10px] uppercase font-bold text-amber-400/90">
              Custom Outcome Text (Replaces systemic modules · One line per entry · Supports {'{{target.name}}'}, {'{{player.name}}'})
            </label>
            <textarea
              data-testid={`${testIdPrefix}-custom-outcome-text`}
              rows={3}
              value={outcome.customOutcomeText || ''}
              onChange={e => onChange({ ...outcome, customOutcomeText: e.target.value })}
              className="w-full bg-stone-900 border border-amber-700/50 focus:border-amber-400 outline-none rounded p-2.5 text-sm text-amber-50 font-serif"
              placeholder="e.g. Gotham's docks fall silent as the Falcone informants scatter into the fog."
            />
          </div>
        ) : (
          <div className="text-[11px] text-stone-400 bg-stone-900/60 border border-stone-800/80 rounded-lg px-2.5 py-2">
            Automatically displays gold, XP, HP, item, NPC relation, faction, and world changes from this action&apos;s effects.
          </div>
        )}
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
            const lines = raw.length > 0 ? raw.split('\n') : undefined;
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
          actionsMap={actionsMap}
          narratives={narrativesList}
          quests={questsList}
          customAudioAssets={customAudioList}
          testIdPrefix={`${testIdPrefix}-effects`}
        />
      </div>

      <CombatOutcomesSection
        outcome={outcome}
        onChange={onChange}
        testIdPrefix={`${testIdPrefix}-combat`}
        renderEffectList={(effs, onEffsChange, prefix) => (
          <EffectListEditor
            effects={effs}
            onChange={onEffsChange}
            agents={agentsMap}
            worldNodes={worldNodesMap}
            factions={factionsList}
            items={itemsMap}
            storyNodes={storyNodesList}
            actionsMap={actionsMap}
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
};

export const ActionEditor: React.FC<ActionEditorProps> = ({ onBack, initialSelectedId }) => {
  const { actions } = useGame();
  const [templates, setTemplates] = useState<Record<string, ActionDefinition>>({});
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
  const [actionIdDraft, setActionIdDraft] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [outcomeTab, setOutcomeTab] = useState<OutcomeTabKey>('SUCCESS');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    setActionIdDraft(selectedId || '');
  }, [selectedId]);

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
    setNarrativesList(modService.getMergedNarratives(mods));
    setQuestsList(modService.getMergedQuests(mods));
    setCustomAudioList(modService.getCustomAudioAssets(mods));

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

  const commitActionIdRename = (): {
    nextTemplates: Record<string, ActionDefinition>;
    nextDeletedIds: string[];
  } | null => {
    if (!selectedId) return { nextTemplates: templates, nextDeletedIds: deletedIds };
    const res = renameRecordKey(templates, selectedId, actionIdDraft);
    if (!res.ok) {
      showToast(res.error);
      setActionIdDraft(selectedId);
      return null;
    }
    if (!res.renamed) {
      setActionIdDraft(selectedId);
      return { nextTemplates: templates, nextDeletedIds: deletedIds };
    }
    const nextDeletedIds = [
      ...deletedIds.filter((id) => id !== res.nextId && id !== selectedId),
      selectedId,
    ];
    setTemplates(res.nextRecord);
    setDeletedIds(nextDeletedIds);
    setSelectedId(res.nextId);
    setActionIdDraft(res.nextId);
    showToast(`Renamed action ID to "${res.nextId}"`);
    return { nextTemplates: res.nextRecord, nextDeletedIds };
  };

  const handleSave = () => {
    let templatesToSave = templates;
    let deletedToSave = deletedIds;
    if (selectedId && actionIdDraft.trim() !== selectedId) {
      const committed = commitActionIdRename();
      if (!committed) return;
      templatesToSave = committed.nextTemplates;
      deletedToSave = committed.nextDeletedIds;
    }
    modService.saveAllActions(templatesToSave, deletedToSave);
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
    setOutcomeTab('SUCCESS');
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
      [newId]: { ...JSON.parse(JSON.stringify(prev[id])), id: newId }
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

  const selectedAction = selectedId ? templates[selectedId] : null;
  const effectiveTab: OutcomeTabKey = selectedAction?.isCheck ? outcomeTab : 'SUCCESS';
  const hasSuccessAlt = hasConfiguredOutcome(selectedAction?.successAlt);
  const hasFailureAlt = hasConfiguredOutcome(selectedAction?.failureAlt);

  const toggleAltOutcome = (branch: 'successAlt' | 'failureAlt', enabled: boolean) => {
    if (!selectedAction) return;
    if (!enabled) {
      updateSelected({ [branch]: undefined });
      return;
    }
    if (branch === 'successAlt') {
      updateSelected({
        successAltMode: selectedAction.successAltMode || 'BY_MARGIN',
        successAltMargin: selectedAction.successAltMargin ?? 4,
        successAltChance: selectedAction.successAltChance ?? 50,
        successAlt: {
          title: 'Exceptional Success',
          log: 'You exceed every expectation! (+20 XP)',
          effects: [{ target: 'PLAYER', field: 'stats.xp', op: 'ADD', value: 20 }],
          trigger: 'CLOSE',
        },
      });
    } else {
      updateSelected({
        failureAltMode: selectedAction.failureAltMode || 'BY_MARGIN',
        failureAltMargin: selectedAction.failureAltMargin ?? 4,
        failureAltChance: selectedAction.failureAltChance ?? 50,
        failureAlt: {
          title: 'Severe Mishap',
          log: 'Things go badly wrong! (-6 HP)',
          effects: [{ target: 'PLAYER', field: 'stats.hp', op: 'SUB', value: 6 }],
          trigger: 'CLOSE',
        },
      });
    }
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
            <Terminal size={18} /> Card Actions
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
            <Plus size={15} /> New Action
          </button>
          {selectedAction && (
            <button
              type="button"
              onClick={() => deleteAction(selectedAction.id)}
              className="bg-red-950/70 hover:bg-red-900 text-red-300 border border-red-800/70 px-3 py-1.5 rounded-lg flex items-center gap-1.5 font-bold text-xs uppercase tracking-wider cursor-pointer"
            >
              <Trash2 size={15} /> Remove
            </button>
          )}
          <button
            type="button"
            data-testid="save-actions-btn"
            onClick={handleSave}
            className="bg-emerald-700 hover:bg-emerald-600 text-white px-4 py-1.5 rounded-lg flex items-center gap-1.5 font-bold text-xs uppercase tracking-wider shadow-lg transition-all cursor-pointer"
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
              aria-label="Create new action"
              className="bg-stone-800 hover:bg-stone-700 border border-stone-700 rounded-lg px-2.5 text-rpg-gold hover:text-white cursor-pointer"
            >
              <Plus size={16} />
            </button>
          </div>
          <div className="p-2 space-y-1">
            {Object.entries(templates)
              .filter(([id]) => id.toLowerCase().includes(searchTerm.toLowerCase()))
              .map(([id, act]: [string, ActionDefinition]) => {
                const sCount = hasConfiguredOutcome(act.successAlt) ? 2 : 1;
                const fCount = hasConfiguredOutcome(act.failureAlt) ? 2 : 1;
                return (
                  <div
                    key={id}
                    className={`group flex items-center justify-between p-2.5 rounded-lg cursor-pointer transition-all border ${
                      selectedId === id
                        ? 'bg-stone-800 border-rpg-gold/60 text-white'
                        : 'border-transparent text-stone-400 hover:bg-stone-800/50 hover:text-stone-200'
                    }`}
                    onClick={() => {
                      setSelectedId(id);
                      if (!act.isCheck) setOutcomeTab('SUCCESS');
                    }}
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-xs truncate font-mono">{id}</div>
                      {act.isCheck && (
                        <div className="text-[10px] text-amber-400 flex gap-1.5 items-center mt-0.5 font-mono">
                          <span className="flex items-center gap-0.5 uppercase">
                            <Zap size={9} /> {act.checkAttribute} DC {act.difficultyClass ?? 10}
                          </span>
                          <span className="px-1 py-0.2 rounded bg-stone-950/90 border border-stone-700 text-[9px] text-stone-300">
                            {sCount}S / {fCount}F
                          </span>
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
                        className="hover:text-blue-400 cursor-pointer"
                        title="Duplicate action"
                        aria-label={`Duplicate ${id}`}
                      >
                        <Copy size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          deleteAction(id);
                        }}
                        className="hover:text-red-400 cursor-pointer"
                        title="Delete action"
                        aria-label={`Delete ${id}`}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                );
              })}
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
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                  <div>
                    <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">
                      Action ID
                    </label>
                    <input
                      data-testid="action-id-input"
                      value={actionIdDraft}
                      onChange={e => setActionIdDraft(e.target.value)}
                      onBlur={() => commitActionIdRename()}
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          e.currentTarget.blur();
                        }
                      }}
                      placeholder="e.g. act_custom_bribe"
                      className="w-full bg-stone-950 border border-stone-700 focus:border-rpg-gold outline-none rounded p-2 text-xs font-mono text-amber-300"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">
                      Default Swipe Label
                    </label>
                    <input
                      data-testid="action-label-input"
                      value={selectedAction.label || ''}
                      onChange={e => updateSelected({ label: e.target.value })}
                      placeholder="e.g. Bribe Guard"
                      className="w-full bg-stone-950 border border-stone-700 focus:border-rpg-gold outline-none rounded p-2 text-xs text-stone-100"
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

                <div className="flex flex-wrap items-center gap-4 mb-4 border-t border-stone-800 pt-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedAction.isCheck || false}
                      onChange={e => {
                        const checked = e.target.checked;
                        updateSelected({
                          isCheck: checked,
                          checkAttribute: selectedAction.checkAttribute || 'str',
                          difficultyClass: selectedAction.difficultyClass ?? 12,
                        });
                        if (!checked) setOutcomeTab('SUCCESS');
                      }}
                      className="w-4 h-4 rounded bg-stone-800 border-stone-600"
                    />
                    <span className="text-xs font-bold uppercase text-stone-300">
                      Skill Check?
                    </span>
                  </label>
                  {selectedAction.isCheck && (
                    <div className="flex items-center gap-2">
                      <select
                        aria-label="Check attribute"
                        value={selectedAction.checkAttribute || 'str'}
                        onChange={e =>
                          updateSelected({ checkAttribute: e.target.value as Attribute })
                        }
                        className="bg-stone-950 border border-stone-700 rounded px-2 py-1 text-xs text-stone-200 uppercase font-mono font-bold"
                      >
                        {ATTRIBUTES.map(a => (
                          <option key={a} value={a}>
                            {a.toUpperCase()}
                          </option>
                        ))}
                      </select>
                      <span className="text-[10px] font-bold uppercase text-stone-500">DC</span>
                      <input
                        type="number"
                        aria-label="Difficulty class"
                        value={selectedAction.difficultyClass ?? 10}
                        onChange={e =>
                          updateSelected({ difficultyClass: parseInt(e.target.value, 10) || 10 })
                        }
                        className="w-16 bg-stone-950 border border-stone-700 rounded px-2 py-1 text-xs text-white text-center font-mono"
                      />
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-4">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] uppercase font-bold text-stone-500">
                      Gold Cost
                    </span>
                    <input
                      type="number"
                      value={selectedAction.reqGold || 0}
                      onChange={e => updateSelected({ reqGold: parseInt(e.target.value, 10) || 0 })}
                      className="w-20 bg-stone-950 border border-stone-800 rounded px-2 py-1 text-xs text-yellow-500 font-mono"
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

              {/* OUTCOMES (DUAL SUCCESS & DUAL FAILURE) */}
              <div className="bg-stone-900/60 p-4 rounded-xl border border-stone-800 flex-1 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-800 pb-3">
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      data-testid="action-tab-success"
                      onClick={() => setOutcomeTab('SUCCESS')}
                      className={`px-3 py-1.5 text-xs font-bold uppercase rounded-lg border flex items-center gap-1.5 cursor-pointer transition-colors ${
                        effectiveTab === 'SUCCESS'
                          ? 'bg-emerald-950/80 border-emerald-500 text-emerald-300'
                          : 'bg-stone-950/60 border-stone-800 text-stone-400 hover:text-stone-200'
                      }`}
                    >
                      <CheckCircle size={13} /> {selectedAction.isCheck ? 'Success #1' : 'Success'}
                    </button>

                    {selectedAction.isCheck && (
                      <>
                        <button
                          type="button"
                          data-testid="action-tab-successAlt"
                          onClick={() => setOutcomeTab('SUCCESS_ALT')}
                          className={`px-3 py-1.5 text-xs font-bold uppercase rounded-lg border flex items-center gap-1.5 cursor-pointer transition-colors ${
                            effectiveTab === 'SUCCESS_ALT'
                              ? 'bg-amber-950/80 border-amber-500 text-amber-300'
                              : 'bg-stone-950/60 border-stone-800 text-stone-400 hover:text-stone-200'
                          }`}
                        >
                          <Sparkles size={13} /> Success #2
                          {hasSuccessAlt && (
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                          )}
                        </button>

                        <button
                          type="button"
                          data-testid="action-tab-failure"
                          onClick={() => setOutcomeTab('FAILURE')}
                          className={`px-3 py-1.5 text-xs font-bold uppercase rounded-lg border flex items-center gap-1.5 cursor-pointer transition-colors ${
                            effectiveTab === 'FAILURE'
                              ? 'bg-red-950/80 border-red-500 text-red-300'
                              : 'bg-stone-950/60 border-stone-800 text-stone-400 hover:text-stone-200'
                          }`}
                        >
                          <XCircle size={13} /> Failure #1
                        </button>

                        <button
                          type="button"
                          data-testid="action-tab-failureAlt"
                          onClick={() => setOutcomeTab('FAILURE_ALT')}
                          className={`px-3 py-1.5 text-xs font-bold uppercase rounded-lg border flex items-center gap-1.5 cursor-pointer transition-colors ${
                            effectiveTab === 'FAILURE_ALT'
                              ? 'bg-rose-950/90 border-rose-500 text-rose-300'
                              : 'bg-stone-950/60 border-stone-800 text-stone-400 hover:text-stone-200'
                          }`}
                        >
                          <Flame size={13} /> Failure #2
                          {hasFailureAlt && (
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
                          )}
                        </button>
                      </>
                    )}
                  </div>

                  {selectedAction.isCheck && (
                    <span className="text-[10px] font-mono text-stone-400 flex items-center gap-1">
                      <Dices size={12} className="text-amber-400" />
                      Dual Outcomes Supported (2 Success · 2 Failure)
                    </span>
                  )}
                </div>

                {/* TAB 1: SUCCESS #1 */}
                {effectiveTab === 'SUCCESS' && (
                  <OutcomeEditor
                    outcome={selectedAction.success || {}}
                    onChange={o => updateSelected({ success: o })}
                    testIdPrefix="outcome-success"
                    titlePlaceholder="e.g. Trusted Ally / Solid Vein"
                    logPlaceholder="e.g. You succeed and gain their trust."
                    agentsMap={agentsMap}
                    worldNodesMap={worldNodesMap}
                    factionsList={factionsList}
                    itemsMap={itemsMap}
                    storyNodesList={storyNodesList}
                    actionsMap={templates}
                    narrativesList={narrativesList}
                    questsList={questsList}
                    customAudioList={customAudioList}
                  />
                )}

                {/* TAB 2: SUCCESS #2 (ALT) */}
                {effectiveTab === 'SUCCESS_ALT' && (
                  <div className="space-y-4">
                    <div className="p-3 rounded-lg bg-amber-950/25 border border-amber-700/40 flex flex-wrap items-center justify-between gap-3">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          data-testid="toggle-successAlt"
                          checked={hasSuccessAlt}
                          onChange={e => toggleAltOutcome('successAlt', e.target.checked)}
                          className="w-4 h-4 rounded bg-stone-900 border-amber-600"
                        />
                        <span className="text-xs font-bold uppercase text-amber-200">
                          Enable 2nd Success Outcome
                        </span>
                      </label>

                      {hasSuccessAlt && (
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            data-testid="successAlt-mode"
                            value={selectedAction.successAltMode || 'BY_MARGIN'}
                            onChange={e =>
                              updateSelected({
                                successAltMode: e.target.value as SkillCheckAltMode,
                              })
                            }
                            className="bg-stone-950 border border-amber-700/60 rounded px-2 py-1 text-xs text-amber-200 font-semibold"
                          >
                            <option value="BY_MARGIN">Roll Margin (or Nat 20)</option>
                            <option value="RANDOM_CHANCE">Random Chance (%)</option>
                          </select>

                          {(selectedAction.successAltMode || 'BY_MARGIN') === 'BY_MARGIN' ? (
                            <label className="flex items-center gap-1.5 text-xs text-stone-300 font-mono">
                              Beat DC by ≥
                              <input
                                type="number"
                                min={1}
                                max={15}
                                data-testid="successAlt-margin"
                                value={selectedAction.successAltMargin ?? 4}
                                onChange={e =>
                                  updateSelected({
                                    successAltMargin: Math.max(1, parseInt(e.target.value, 10) || 4),
                                  })
                                }
                                className="w-14 bg-stone-950 border border-stone-700 rounded px-1.5 py-1 text-xs text-center text-amber-300"
                              />
                            </label>
                          ) : (
                            <label className="flex items-center gap-1.5 text-xs text-stone-300 font-mono">
                              Chance
                              <input
                                type="number"
                                min={1}
                                max={99}
                                data-testid="successAlt-chance"
                                value={selectedAction.successAltChance ?? 50}
                                onChange={e =>
                                  updateSelected({
                                    successAltChance: Math.max(
                                      1,
                                      Math.min(99, parseInt(e.target.value, 10) || 50)
                                    ),
                                  })
                                }
                                className="w-14 bg-stone-950 border border-stone-700 rounded px-1.5 py-1 text-xs text-center text-amber-300"
                              />
                              %
                            </label>
                          )}
                        </div>
                      )}
                    </div>

                    {hasSuccessAlt ? (
                      <OutcomeEditor
                        outcome={selectedAction.successAlt || {}}
                        onChange={o => updateSelected({ successAlt: o })}
                        testIdPrefix="outcome-successAlt"
                        titlePlaceholder="e.g. Watch Commendation / Master Heist"
                        logPlaceholder="e.g. Your exceptional roll earns bonus gold and respect!"
                        agentsMap={agentsMap}
                        worldNodesMap={worldNodesMap}
                        factionsList={factionsList}
                        itemsMap={itemsMap}
                        storyNodesList={storyNodesList}
                        actionsMap={templates}
                        narrativesList={narrativesList}
                        questsList={questsList}
                        customAudioList={customAudioList}
                      />
                    ) : (
                      <div className="p-4 rounded-lg bg-stone-950/70 border border-stone-800 text-xs text-stone-400">
                        Enable a 2nd Success Outcome to reward high-margin rolls (or Nat 20s) or add a second randomized success twist.
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 3: FAILURE #1 */}
                {effectiveTab === 'FAILURE' && (
                  <OutcomeEditor
                    outcome={selectedAction.failure || {}}
                    onChange={o => updateSelected({ failure: o })}
                    testIdPrefix="outcome-failure"
                    titlePlaceholder="e.g. Road Inspection Fine / Caught & Fined"
                    logPlaceholder="e.g. You fail the check and suffer a costly setback."
                    agentsMap={agentsMap}
                    worldNodesMap={worldNodesMap}
                    factionsList={factionsList}
                    itemsMap={itemsMap}
                    storyNodesList={storyNodesList}
                    actionsMap={templates}
                    narrativesList={narrativesList}
                    questsList={questsList}
                    customAudioList={customAudioList}
                  />
                )}

                {/* TAB 4: FAILURE #2 (ALT) */}
                {effectiveTab === 'FAILURE_ALT' && (
                  <div className="space-y-4">
                    <div className="p-3 rounded-lg bg-rose-950/25 border border-rose-700/40 flex flex-wrap items-center justify-between gap-3">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          data-testid="toggle-failureAlt"
                          checked={hasFailureAlt}
                          onChange={e => toggleAltOutcome('failureAlt', e.target.checked)}
                          className="w-4 h-4 rounded bg-stone-900 border-rose-600"
                        />
                        <span className="text-xs font-bold uppercase text-rose-200">
                          Enable 2nd Failure Outcome
                        </span>
                      </label>

                      {hasFailureAlt && (
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            data-testid="failureAlt-mode"
                            value={selectedAction.failureAltMode || 'BY_MARGIN'}
                            onChange={e =>
                              updateSelected({
                                failureAltMode: e.target.value as SkillCheckAltMode,
                              })
                            }
                            className="bg-stone-950 border border-rose-700/60 rounded px-2 py-1 text-xs text-rose-200 font-semibold"
                          >
                            <option value="BY_MARGIN">Roll Margin (or Nat 1)</option>
                            <option value="RANDOM_CHANCE">Random Chance (%)</option>
                          </select>

                          {(selectedAction.failureAltMode || 'BY_MARGIN') === 'BY_MARGIN' ? (
                            <label className="flex items-center gap-1.5 text-xs text-stone-300 font-mono">
                              Miss DC by ≥
                              <input
                                type="number"
                                min={1}
                                max={15}
                                data-testid="failureAlt-margin"
                                value={selectedAction.failureAltMargin ?? 4}
                                onChange={e =>
                                  updateSelected({
                                    failureAltMargin: Math.max(1, parseInt(e.target.value, 10) || 4),
                                  })
                                }
                                className="w-14 bg-stone-950 border border-stone-700 rounded px-1.5 py-1 text-xs text-center text-rose-300"
                              />
                            </label>
                          ) : (
                            <label className="flex items-center gap-1.5 text-xs text-stone-300 font-mono">
                              Chance
                              <input
                                type="number"
                                min={1}
                                max={99}
                                data-testid="failureAlt-chance"
                                value={selectedAction.failureAltChance ?? 50}
                                onChange={e =>
                                  updateSelected({
                                    failureAltChance: Math.max(
                                      1,
                                      Math.min(99, parseInt(e.target.value, 10) || 50)
                                    ),
                                  })
                                }
                                className="w-14 bg-stone-950 border border-stone-700 rounded px-1.5 py-1 text-xs text-center text-rose-300"
                              />
                              %
                            </label>
                          )}
                        </div>
                      )}
                    </div>

                    {hasFailureAlt ? (
                      <OutcomeEditor
                        outcome={selectedAction.failureAlt || {}}
                        onChange={o => updateSelected({ failureAlt: o })}
                        testIdPrefix="outcome-failureAlt"
                        titlePlaceholder="e.g. Warrant Alert! / Alarm Raised!"
                        logPlaceholder="e.g. A catastrophic blunder triggers an ambush or severe penalty!"
                        agentsMap={agentsMap}
                        worldNodesMap={worldNodesMap}
                        factionsList={factionsList}
                        itemsMap={itemsMap}
                        storyNodesList={storyNodesList}
                        actionsMap={templates}
                        narrativesList={narrativesList}
                        questsList={questsList}
                        customAudioList={customAudioList}
                      />
                    ) : (
                      <div className="p-4 rounded-lg bg-stone-950/70 border border-stone-800 text-xs text-stone-400">
                        Enable a 2nd Failure Outcome for dramatic severe-miss consequences (e.g., triggering Combat on a bad miss or 50/50 random twist).
                      </div>
                    )}
                  </div>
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
