import React, { useEffect, useMemo, useState } from 'react';
import {
  Agent,
  Attribute,
  EventOption,
  FactionDefinition,
  StoryTreeBranch,
  StoryTreeNode,
  StoryWorldChange,
  WorldNode,
} from '../../types';
import { modService } from '../../services/modService';
import { useGame } from '../../context/GameContext';
import { DelimitedTextInput } from './shared/DelimitedTextInput';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  GitBranch,
  Globe,
  MapPin,
  MessageSquare,
  Plus,
  Save,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';

interface StoryTreeEditorProps {
  initialSelectedId?: string | null;
  onBack: () => void;
}

type EditorTab = 'IDENTITY' | 'WORLD_LINK' | 'EVENT' | 'CHANGES';

const BRANCH_OPTIONS: Array<{ id: StoryTreeBranch; label: string; color: string }> = [
  { id: 'REALM', label: 'Realm (Common)', color: '#d9b664' },
  { id: 'CROWN', label: 'Crown', color: '#e05252' },
  { id: 'GUILD', label: 'Syndicate / Guild', color: '#46b978' },
  { id: 'ARCANE', label: 'Arcane / Conclave', color: '#5b95f9' },
];

const ATTRIBUTES: Attribute[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

const PORTRAIT_PRESETS = [
  'elder.png',
  'guard.png',
  'merchant.png',
  'alchemist.png',
  'bandit.png',
  'orc.png',
  'wolf.png',
  'goblin.png',
  'skeleton.png',
];

const CHANGE_KINDS: Array<{ kind: StoryWorldChange['kind']; label: string }> = [
  { kind: 'LOCATION_MUTATION', label: 'Location Stability / Control' },
  { kind: 'FACTION_STANDING', label: 'Faction Standing Delta' },
  { kind: 'AGENT_DIALOGUE', label: 'Update NPC Dialogue' },
  { kind: 'PLAYER_FACTION', label: 'Grant Player Faction Title' },
  { kind: 'PLAYER_ITEM', label: 'Grant Item to Player' },
  { kind: 'PLAYER_RESOURCE', label: 'Grant Gold / XP' },
];

const createBlankStoryNode = (existingNodes: StoryTreeNode[]): StoryTreeNode => {
  const maxTier = existingNodes.reduce((m, n) => Math.max(m, n.tier), 0);
  const id = `story_custom_${Date.now()}`;
  return {
    id,
    title: 'New Strategic Focus',
    subtitle: 'Custom Realm Decree',
    branch: 'CROWN',
    tier: Math.min(5, maxTier),
    col: 2,
    icon: 'elder.png',
    summary: 'Describe how this strategic focus reshapes the realm and its factions.',
    worldObjectiveHint: 'Resolve this focus directly or meet its key envoy on the world map.',
    prerequisites: [],
    prereqMode: 'ALL',
    mutuallyExclusiveWith: [],
    locationId: 'crossroads',
    targetAgentId: 'npc_elder_thorn',
    eventTitle: 'Council of the Crossroads',
    eventDescription:
      'Envoys gather as your new strategic focus takes effect across the realm. Decide how to enact it.',
    eventDialogue: [
      'Your decree will echo through every road and citadel. How shall we proceed?',
    ],
    eventOptions: [
      {
        id: `${id}_opt_complete`,
        label: 'Enact Focus Decree',
        action: {
          id: `act_${id}_complete`,
          success: {
            log: 'Your decree takes hold across the realm.',
            completeStoryNodeId: id,
            trigger: 'CLOSE',
          },
        },
      },
      {
        id: `${id}_opt_defer`,
        label: 'Keep Focus Active (Meet in World)',
        action: {
          id: `act_${id}_defer`,
          success: {
            log: 'You keep this focus active to pursue it directly in the world.',
            trigger: 'CLOSE',
          },
        },
      },
    ],
    worldChanges: [
      {
        kind: 'LOCATION_MUTATION',
        locationId: 'crossroads',
        stabilityDelta: 5,
        summary: 'Crossroads Stability +5%',
      },
      {
        kind: 'FACTION_STANDING',
        factionId: 'CROWN',
        standingDelta: 10,
        summary: 'Crown of Alerion +10 Standing',
      },
    ],
    storyFlagsGranted: [],
  };
};

export const StoryTreeEditor: React.FC<StoryTreeEditorProps> = ({
  initialSelectedId,
  onBack,
}) => {
  const { actions } = useGame();
  const [nodes, setNodes] = useState<StoryTreeNode[]>([]);
  const [worldNodes, setWorldNodes] = useState<Record<string, WorldNode>>({});
  const [agentsMap, setAgentsMap] = useState<Record<string, Agent>>({});
  const [factions, setFactions] = useState<FactionDefinition[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [formData, setFormData] = useState<StoryTreeNode>(() => createBlankStoryNode([]));
  const [activeTab, setActiveTab] = useState<EditorTab>('IDENTITY');
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3000);
  };

  const loadAll = (selectTargetId?: string | null) => {
    const mods = modService.loadMods();
    const mergedStory = modService.getMergedStoryNodes(mods);
    setNodes(mergedStory);
    setWorldNodes(modService.getMergedWorldNodes(mods));
    setAgentsMap(modService.getAllAgentsAndMobs(mods));
    setFactions(modService.getMergedFactions(mods));

    if (selectTargetId === '__NEW__') {
      const fresh = createBlankStoryNode(mergedStory);
      setSelectedId(fresh.id);
      setFormData(fresh);
      setConfirmDelete(false);
      return;
    }

    const chosen =
      mergedStory.find((n) => n.id === (selectTargetId || selectedId)) || mergedStory[0];
    if (chosen) {
      setSelectedId(chosen.id);
      setFormData(JSON.parse(JSON.stringify(chosen)));
    } else {
      const fresh = createBlankStoryNode(mergedStory);
      setSelectedId(fresh.id);
      setFormData(fresh);
    }
    setConfirmDelete(false);
  };

  useEffect(() => {
    loadAll(initialSelectedId);
  }, [initialSelectedId]);

  const handleSelectNode = (node: StoryTreeNode) => {
    setSelectedId(node.id);
    setFormData(JSON.parse(JSON.stringify(node)));
    setConfirmDelete(false);
  };

  const handleCreateNew = () => {
    const fresh = createBlankStoryNode(nodes);
    setSelectedId(fresh.id);
    setFormData(fresh);
    setActiveTab('IDENTITY');
    setConfirmDelete(false);
    showToast('Draft focus created — customize and click Save Focus.');
  };

  const validationWarnings = useMemo(() => {
    const warnings: string[] = [];
    const nodeIds = new Set(nodes.map((n) => n.id));
    if (!formData.id.trim()) warnings.push('Focus ID cannot be empty.');
    if (!formData.title.trim()) warnings.push('Focus Title cannot be empty.');
    (formData.prerequisites || []).forEach((pid) => {
      if (!nodeIds.has(pid)) warnings.push(`Missing prerequisite node: ${pid}`);
    });
    if (!worldNodes[formData.locationId]) {
      warnings.push(`Linked location "${formData.locationId}" does not exist.`);
    }
    if (!formData.eventOptions || formData.eventOptions.length === 0) {
      warnings.push('Add at least one Event Choice so players can resolve this focus.');
    }
    return warnings;
  }, [formData, nodes, worldNodes]);

  const handleSave = () => {
    const cleanId = formData.id.trim();
    if (!cleanId || !formData.title.trim()) {
      showToast('Focus ID and Title are required.');
      return;
    }
    const normalized: StoryTreeNode = {
      ...formData,
      id: cleanId,
      title: formData.title.trim(),
      subtitle: formData.subtitle.trim() || 'Realm Focus',
      tier: Math.max(0, Math.min(8, Number(formData.tier) || 0)),
      col: Math.max(0, Math.min(4, Number(formData.col) || 0)),
      prerequisites: (formData.prerequisites || []).filter((id) => id !== cleanId),
      mutuallyExclusiveWith: (formData.mutuallyExclusiveWith || []).filter((id) => id !== cleanId),
      eventOptions: (formData.eventOptions || []).map((opt) => ({
        ...opt,
        action: {
          ...opt.action,
          completeStoryNodeId: opt.action.completeStoryNodeId ? cleanId : undefined,
          activateStoryNodeId: opt.action.activateStoryNodeId ? cleanId : undefined,
        },
      })),
    };

    modService.upsertStoryNode(normalized);
    actions.reloadMods();
    loadAll(normalized.id);
    showToast(`Saved story focus "${normalized.title}".`);
  };

  const handleDelete = () => {
    const targetId = formData.id;
    modService.deleteStoryNode(targetId);
    actions.reloadMods();
    loadAll(null);
    showToast(`Removed story focus "${formData.title}".`);
  };

  // --- MINI-GRAPH COORDINATES ---
  const graphNodes = useMemo(() => {
    const previewList = nodes.some((n) => n.id === formData.id)
      ? nodes.map((n) => (n.id === formData.id ? formData : n))
      : [...nodes, formData];
    return previewList;
  }, [nodes, formData]);

  const maxTier = useMemo(
    () => Math.max(3, ...graphNodes.map((n) => n.tier || 0)),
    [graphNodes]
  );

  const getMiniPos = (tier: number, col: number) => ({
    x: 28 + Math.max(0, Math.min(4, col)) * 56,
    y: 22 + Math.max(0, tier) * 44,
  });

  const branchColor = (branch: StoryTreeBranch) =>
    BRANCH_OPTIONS.find((b) => b.id === branch)?.color || '#d9b664';

  const filteredNodes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return nodes.filter(
      (n) =>
        !q ||
        n.title.toLowerCase().includes(q) ||
        n.id.toLowerCase().includes(q) ||
        n.branch.toLowerCase().includes(q)
    );
  }, [nodes, search]);

  const toggleIdInList = (field: 'prerequisites' | 'mutuallyExclusiveWith', targetId: string) => {
    setFormData((prev) => {
      const current = prev[field] || [];
      const next = current.includes(targetId)
        ? current.filter((id) => id !== targetId)
        : [...current, targetId];
      return { ...prev, [field]: next };
    });
  };

  // --- DIALOGUE & EVENT OPTION HELPERS ---
  const addDialogueLine = () => {
    setFormData((prev) => ({
      ...prev,
      eventDialogue: [...(prev.eventDialogue || []), 'Speak your counsel, hero.'],
    }));
  };

  const addEventOption = () => {
    const newOpt: EventOption = {
      id: `opt_${Date.now()}`,
      label: 'New Focus Decision',
      action: {
        id: `act_${Date.now()}`,
        success: {
          log: 'Your decision reshapes the realm.',
          completeStoryNodeId: formData.id,
          trigger: 'CLOSE',
        },
      },
    };
    setFormData((prev) => ({
      ...prev,
      eventOptions: [...(prev.eventOptions || []), newOpt],
    }));
  };

  const updateEventOption = (idx: number, updater: (opt: EventOption) => EventOption) => {
    setFormData((prev) => ({
      ...prev,
      eventOptions: prev.eventOptions.map((o, i) => (i === idx ? updater(o) : o)),
    }));
  };

  const removeEventOption = (idx: number) => {
    setFormData((prev) => ({
      ...prev,
      eventOptions: prev.eventOptions.filter((_, i) => i !== idx),
    }));
  };

  // --- WORLD CHANGE HELPERS ---
  const addWorldChange = (kind: StoryWorldChange['kind']) => {
    const firstLoc = Object.keys(worldNodes)[0] || 'crossroads';
    const firstFaction = factions[0]?.id || 'CROWN';
    const base: StoryWorldChange =
      kind === 'LOCATION_MUTATION'
        ? {
            kind,
            locationId: formData.locationId || firstLoc,
            stabilityDelta: 5,
            summary: `${worldNodes[formData.locationId]?.name || firstLoc} Stability +5%`,
          }
        : kind === 'FACTION_STANDING'
          ? {
              kind,
              factionId: firstFaction,
              standingDelta: 10,
              summary: `${firstFaction} +10 Standing`,
            }
          : kind === 'AGENT_DIALOGUE'
            ? {
                kind,
                agentId: formData.targetAgentId || 'npc_elder_thorn',
                dialogues: ['“The realm remembers what you chose.”'],
                summary: 'NPC updates dialogue after focus',
              }
            : kind === 'PLAYER_FACTION'
              ? {
                  kind,
                  faction: 'Crown Envoy',
                  summary: 'Joined Crown Envoy',
                }
              : kind === 'PLAYER_ITEM'
                ? {
                    kind,
                    itemId: 'potion_heal_minor',
                    quantity: 1,
                    summary: '+1x Minor Healing Potion',
                  }
                : {
                    kind: 'PLAYER_RESOURCE',
                    goldDelta: 50,
                    xpDelta: 60,
                    summary: '+50 Gold, +60 XP',
                  };

    setFormData((prev) => ({
      ...prev,
      worldChanges: [...(prev.worldChanges || []), base],
    }));
  };

  const updateWorldChange = (idx: number, patch: Partial<StoryWorldChange>) => {
    setFormData((prev) => ({
      ...prev,
      worldChanges: prev.worldChanges.map((c, i) => (i === idx ? { ...c, ...patch } : c)),
    }));
  };

  const removeWorldChange = (idx: number) => {
    setFormData((prev) => ({
      ...prev,
      worldChanges: prev.worldChanges.filter((_, i) => i !== idx),
    }));
  };

  const otherNodes = useMemo(
    () => nodes.filter((n) => n.id !== formData.id),
    [nodes, formData.id]
  );

  const npcList = useMemo(
    () => (Object.values(agentsMap) as Agent[]).filter((a) => a.id !== 'player'),
    [agentsMap]
  );

  return (
    <div
      data-testid="story-tree-editor"
      className="flex flex-col h-full bg-[#0b0d0e] text-stone-200 overflow-hidden"
    >
      {/* Top Bar */}
      <div className="px-4 py-3 border-b border-white/10 bg-[#111316] flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 text-stone-300 hover:text-white bg-[#16191e] hover:bg-[#1e2229] px-3 py-1.5 rounded-lg border border-white/10 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap"
          >
            <ArrowLeft size={14} /> Dashboard
          </button>
          <div>
            <h1 className="text-base md:text-lg font-serif font-semibold text-[#f3efe7] flex items-center gap-2">
              <GitBranch size={17} className="text-[#d9b664]" />
              <span>Story Tree Focus Editor</span>
            </h1>
            <p className="text-[11px] text-stone-400">
              Author HoI-style realm focuses, branch prerequisites, live events, and world mutations
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {toast && (
            <div className="flex items-center gap-1.5 bg-emerald-950/90 border border-emerald-500/40 text-emerald-300 px-3 py-1.5 rounded-lg text-xs">
              <CheckCircle2 size={14} />
              <span>{toast}</span>
            </div>
          )}

          <button
            type="button"
            data-testid="story-editor-create-btn"
            onClick={handleCreateNew}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#16191e] hover:bg-[#1e2229] text-[#d9b664] border border-[#d9b664]/40 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
          >
            <Plus size={14} /> Add Focus Node
          </button>

          {nodes.some((n) => n.id === formData.id) &&
            (!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-950/50 hover:bg-rose-900/70 text-rose-300 border border-rose-500/30 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap"
              >
                <Trash2 size={13} /> Delete
              </button>
            ) : (
              <div className="flex items-center gap-1.5 bg-rose-950/80 border border-rose-500/50 px-2.5 py-1 rounded-lg text-xs">
                <span className="text-rose-200">Delete?</span>
                <button
                  type="button"
                  onClick={handleDelete}
                  className="px-2 py-0.5 rounded bg-rose-600 hover:bg-rose-500 text-white font-semibold cursor-pointer"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-2 py-0.5 rounded bg-[#16191e] text-stone-300 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ))}

          <button
            type="button"
            data-testid="story-editor-save-btn"
            onClick={handleSave}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#d9b664] hover:bg-[#e5c77e] text-[#0b0d0e] font-semibold text-xs cursor-pointer transition-colors whitespace-nowrap"
          >
            <Save size={14} /> Save Focus
          </button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        {/* LEFT PANE: Live Miniature Graph + Searchable List */}
        <div className="w-full lg:w-80 border-b lg:border-b-0 lg:border-r border-white/10 bg-[#111316]/70 flex flex-col shrink-0 max-h-72 lg:max-h-none overflow-hidden">
          {/* Interactive Miniature Graph */}
          <div className="p-3 border-b border-white/10 bg-[#0b0d0e]">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                Focus Graph Preview
              </span>
              <span className="text-[10px] font-mono text-stone-500 tabular-nums">
                {graphNodes.length} nodes
              </span>
            </div>
            <div className="rounded-xl bg-[#111316] border border-white/8 overflow-auto max-h-48">
              <svg
                width="284"
                height={Math.max(150, (maxTier + 1) * 44 + 24)}
                className="block mx-auto"
              >
                {/* Prerequisite Edges */}
                {graphNodes.map((node) => {
                  const to = getMiniPos(node.tier, node.col);
                  return (node.prerequisites || []).map((pid) => {
                    const parent = graphNodes.find((n) => n.id === pid);
                    if (!parent) return null;
                    const from = getMiniPos(parent.tier, parent.col);
                    return (
                      <line
                        key={`${pid}_${node.id}`}
                        x1={from.x}
                        y1={from.y}
                        x2={to.x}
                        y2={to.y}
                        stroke={node.id === formData.id ? '#d9b664' : 'rgba(255,255,255,0.2)'}
                        strokeWidth={node.id === formData.id ? 2 : 1.2}
                        strokeDasharray={node.prereqMode === 'ANY' ? '3 3' : undefined}
                      />
                    );
                  });
                })}

                {/* Nodes */}
                {graphNodes.map((node) => {
                  const pos = getMiniPos(node.tier, node.col);
                  const isSel = node.id === formData.id;
                  return (
                    <g
                      key={node.id}
                      className="cursor-pointer"
                      onClick={() => handleSelectNode(node)}
                    >
                      <circle
                        cx={pos.x}
                        cy={pos.y}
                        r={isSel ? 11 : 8}
                        fill={isSel ? '#d9b664' : '#16191e'}
                        stroke={branchColor(node.branch)}
                        strokeWidth={isSel ? 2.5 : 1.8}
                      />
                      <title>{`${node.title} (T${node.tier}, C${node.col})`}</title>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* Search & List */}
          <div className="p-2.5 border-b border-white/8">
            <div className="relative">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter focus nodes..."
                className="w-full bg-[#0b0d0e] border border-white/10 focus:border-[#d9b664] rounded-lg pl-7 pr-2.5 py-1.5 text-xs text-stone-100 outline-none"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {filteredNodes.map((n) => {
              const isSelected = n.id === formData.id;
              return (
                <button
                  key={n.id}
                  type="button"
                  data-testid={`story-node-item-${n.id}`}
                  onClick={() => handleSelectNode(n)}
                  className={`w-full text-left p-2.5 rounded-xl border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#1a1d24] border-[#d9b664]/70 text-white'
                      : 'bg-[#111316]/60 border-white/5 text-stone-300 hover:bg-[#16191e]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-serif font-semibold text-xs truncate">{n.title}</span>
                    <span className="text-[10px] font-mono text-stone-400 tabular-nums shrink-0">
                      T{n.tier}·C{n.col}
                    </span>
                  </div>
                  <div className="text-[10px] font-mono text-stone-500 mt-0.5 flex items-center gap-1.5 truncate">
                    <span style={{ color: branchColor(n.branch) }}>{n.branch}</span>
                    <span>·</span>
                    <span className="truncate">{worldNodes[n.locationId]?.name || n.locationId}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* RIGHT PANE: Structured 4-Tab Editor */}
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
          {/* Sub-Tab Bar */}
          <div className="px-4 py-2.5 border-b border-white/10 bg-[#111316] flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1 rounded-lg bg-[#0b0d0e] border border-white/10 p-0.5 overflow-x-auto">
              {(
                [
                  { id: 'IDENTITY', label: '1. Graph & Identity', icon: <GitBranch size={13} /> },
                  { id: 'WORLD_LINK', label: '2. World & NPC Link', icon: <MapPin size={13} /> },
                  { id: 'EVENT', label: '3. Event & Choices', icon: <MessageSquare size={13} /> },
                  {
                    id: 'CHANGES',
                    label: `4. World Changes (${formData.worldChanges.length})`,
                    icon: <Globe size={13} />,
                  },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  data-testid={`story-tab-${t.id.toLowerCase()}`}
                  onClick={() => setActiveTab(t.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === t.id
                      ? 'bg-[#d9b664] text-[#0b0d0e]'
                      : 'text-stone-400 hover:text-stone-100'
                  }`}
                >
                  {t.icon}
                  <span>{t.label}</span>
                </button>
              ))}
            </div>

            {validationWarnings.length > 0 && (
              <div className="text-[11px] text-amber-300 flex items-center gap-1.5">
                <AlertTriangle size={13} />
                <span>{validationWarnings[0]}</span>
              </div>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-5">
            {/* TAB 1: GRAPH & IDENTITY */}
            {activeTab === 'IDENTITY' && (
              <div className="max-w-4xl space-y-5">
                <div className="bg-[#111316] border border-white/10 rounded-xl p-4 space-y-4">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-[#d9b664]">
                    Focus Identity &amp; Tree Placement
                  </h2>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[10px] font-semibold uppercase text-stone-400 mb-1">
                        Focus Node ID
                      </label>
                      <input
                        type="text"
                        data-testid="story-id-input"
                        value={formData.id}
                        onChange={(e) => setFormData((prev) => ({ ...prev, id: e.target.value }))}
                        className="w-full bg-[#0b0d0e] border border-white/10 focus:border-[#d9b664] rounded-lg px-3 py-1.5 text-xs font-mono text-[#d9b664] outline-none"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[10px] font-semibold uppercase text-stone-400 mb-1">
                        Focus Title
                      </label>
                      <input
                        type="text"
                        data-testid="story-title-input"
                        value={formData.title}
                        onChange={(e) => setFormData((prev) => ({ ...prev, title: e.target.value }))}
                        className="w-full bg-[#0b0d0e] border border-white/10 focus:border-[#d9b664] rounded-lg px-3 py-1.5 text-sm font-serif font-semibold text-white outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-[10px] font-semibold uppercase text-stone-400 mb-1">
                        Subtitle / Doctrine Tagline
                      </label>
                      <input
                        type="text"
                        value={formData.subtitle}
                        onChange={(e) => setFormData((prev) => ({ ...prev, subtitle: e.target.value }))}
                        className="w-full bg-[#0b0d0e] border border-white/10 rounded-lg px-3 py-1.5 text-xs text-stone-200 outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold uppercase text-stone-400 mb-1">
                        Doctrine Branch
                      </label>
                      <select
                        value={formData.branch}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            branch: e.target.value as StoryTreeBranch,
                          }))
                        }
                        className="w-full bg-[#0b0d0e] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-stone-200"
                      >
                        {BRANCH_OPTIONS.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold uppercase text-stone-400 mb-1">
                        Icon Portrait
                      </label>
                      <select
                        value={formData.icon}
                        onChange={(e) => setFormData((prev) => ({ ...prev, icon: e.target.value }))}
                        className="w-full bg-[#0b0d0e] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-stone-200"
                      >
                        {PORTRAIT_PRESETS.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[10px] font-semibold uppercase text-stone-400 mb-1">
                        Tier (Row 0–6)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={6}
                        value={formData.tier}
                        onChange={(e) =>
                          setFormData((prev) => ({ ...prev, tier: Number(e.target.value) || 0 }))
                        }
                        className="w-full bg-[#0b0d0e] border border-white/10 rounded-lg px-3 py-1.5 text-xs font-mono text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold uppercase text-stone-400 mb-1">
                        Column (0–4)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={4}
                        value={formData.col}
                        onChange={(e) =>
                          setFormData((prev) => ({ ...prev, col: Number(e.target.value) || 0 }))
                        }
                        className="w-full bg-[#0b0d0e] border border-white/10 rounded-lg px-3 py-1.5 text-xs font-mono text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold uppercase text-stone-400 mb-1">
                        Min Level Req
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={formData.requirements?.minLevel || 0}
                        onChange={(e) => {
                          const val = Number(e.target.value) || 0;
                          setFormData((prev) => ({
                            ...prev,
                            requirements: {
                              ...(prev.requirements || {}),
                              minLevel: val > 0 ? val : undefined,
                            },
                          }));
                        }}
                        className="w-full bg-[#0b0d0e] border border-white/10 rounded-lg px-3 py-1.5 text-xs font-mono text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold uppercase text-stone-400 mb-1">
                        Prereq Logic
                      </label>
                      <select
                        value={formData.prereqMode || 'ALL'}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            prereqMode: e.target.value as 'ALL' | 'ANY',
                          }))
                        }
                        className="w-full bg-[#0b0d0e] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-stone-200"
                      >
                        <option value="ALL">ALL Selected (AND)</option>
                        <option value="ANY">ANY Selected (OR)</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold uppercase text-stone-400 mb-1">
                      Focus Summary
                    </label>
                    <textarea
                      rows={2}
                      value={formData.summary}
                      onChange={(e) => setFormData((prev) => ({ ...prev, summary: e.target.value }))}
                      className="w-full bg-[#0b0d0e] border border-white/10 rounded-lg p-2.5 text-xs text-stone-200"
                    />
                  </div>
                </div>

                {/* Prerequisites & Mutual Exclusions */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-[#111316] border border-white/10 rounded-xl p-4 space-y-2.5">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-300">
                      Prerequisite Focuses ({formData.prerequisites.length})
                    </h3>
                    <p className="text-[11px] text-stone-500">
                      Players must complete {formData.prereqMode === 'ANY' ? 'at least one' : 'all'} checked focuses before unlocking this node.
                    </p>
                    <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                      {otherNodes.map((n) => {
                        const checked = formData.prerequisites.includes(n.id);
                        return (
                          <label
                            key={n.id}
                            className={`flex items-center gap-2 p-2 rounded-lg border text-xs cursor-pointer ${
                              checked
                                ? 'bg-[#1a1d24] border-[#d9b664]/60 text-white'
                                : 'bg-[#0b0d0e] border-white/6 text-stone-400'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleIdInList('prerequisites', n.id)}
                              className="accent-[#d9b664]"
                            />
                            <span className="truncate flex-1">{n.title}</span>
                            <span className="text-[10px] font-mono text-stone-500">T{n.tier}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div className="bg-[#111316] border border-white/10 rounded-xl p-4 space-y-2.5">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                      Mutually Exclusive Branches ({(formData.mutuallyExclusiveWith || []).length})
                    </h3>
                    <p className="text-[11px] text-stone-500">
                      Completing this node permanently locks checked opposing doctrines.
                    </p>
                    <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                      {otherNodes.map((n) => {
                        const checked = (formData.mutuallyExclusiveWith || []).includes(n.id);
                        return (
                          <label
                            key={n.id}
                            className={`flex items-center gap-2 p-2 rounded-lg border text-xs cursor-pointer ${
                              checked
                                ? 'bg-amber-950/35 border-amber-500/60 text-amber-200'
                                : 'bg-[#0b0d0e] border-white/6 text-stone-400'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleIdInList('mutuallyExclusiveWith', n.id)}
                              className="accent-amber-400"
                            />
                            <span className="truncate flex-1">{n.title}</span>
                            <span className="text-[10px] font-mono text-stone-500">{n.branch}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: WORLD & NPC LINK */}
            {activeTab === 'WORLD_LINK' && (
              <div className="max-w-4xl space-y-5">
                <div className="bg-[#111316] border border-white/10 rounded-xl p-4 space-y-4">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-[#d9b664]">
                    World Map &amp; NPC Grounding
                  </h2>
                  <p className="text-xs text-stone-400">
                    Tie this focus directly to a map location and resident NPC so the player can resolve it either from the Story Tree or by visiting the NPC in the world.
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] font-semibold uppercase text-stone-400 mb-1">
                        Target World Location
                      </label>
                      <select
                        value={formData.locationId}
                        onChange={(e) =>
                          setFormData((prev) => ({ ...prev, locationId: e.target.value }))
                        }
                        className="w-full bg-[#0b0d0e] border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
                      >
                        {(Object.values(worldNodes) as WorldNode[]).map((loc) => (
                          <option key={loc.id} value={loc.id}>
                            {loc.name} ({loc.id})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] font-semibold uppercase text-stone-400 mb-1">
                        Key NPC / Encounter Target
                      </label>
                      <select
                        value={formData.targetAgentId}
                        onChange={(e) =>
                          setFormData((prev) => ({ ...prev, targetAgentId: e.target.value }))
                        }
                        className="w-full bg-[#0b0d0e] border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
                      >
                        {npcList.map((ag) => (
                          <option key={ag.id} value={ag.id}>
                            {ag.name} ({ag.type} · {ag.id})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold uppercase text-stone-400 mb-1">
                      World Objective Hint (Shown on Map &amp; Story Tree)
                    </label>
                    <input
                      type="text"
                      value={formData.worldObjectiveHint || ''}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, worldObjectiveHint: e.target.value }))
                      }
                      placeholder="e.g., Speak with Elder Thorn at the Crossroads or trigger directly."
                      className="w-full bg-[#0b0d0e] border border-white/10 rounded-lg px-3 py-2 text-xs text-stone-200"
                    />
                  </div>
                </div>

                {/* Live NPC Card Injection */}
                <div className="bg-[#111316] border border-white/10 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-200">
                        Live NPC Card Option (Optional)
                      </h3>
                      <p className="text-[11px] text-stone-400">
                        When this focus is active, inject a dedicated Story Focus action onto the target NPC&apos;s encounter card.
                      </p>
                    </div>
                    <label className="flex items-center gap-2 text-xs text-stone-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(formData.worldNpcOption)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setFormData((prev) => ({
                              ...prev,
                              worldNpcOption: {
                                id: `opt_world_${prev.id}`,
                                label: `Story Focus: ${prev.title}`,
                                action: {
                                  id: `act_world_${prev.id}`,
                                  success: {
                                    log: `Completed "${prev.title}" directly in the world.`,
                                    completeStoryNodeId: prev.id,
                                    trigger: 'CLOSE',
                                  },
                                },
                              },
                            }));
                          } else {
                            setFormData((prev) => ({ ...prev, worldNpcOption: undefined }));
                          }
                        }}
                        className="accent-[#d9b664]"
                      />
                      <span>Enable NPC Card Option</span>
                    </label>
                  </div>

                  {formData.worldNpcOption && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                      <div>
                        <label className="block text-[10px] font-semibold uppercase text-stone-400 mb-1">
                          Card Option Button Label
                        </label>
                        <input
                          type="text"
                          value={formData.worldNpcOption.label}
                          onChange={(e) =>
                            setFormData((prev) => ({
                              ...prev,
                              worldNpcOption: prev.worldNpcOption
                                ? { ...prev.worldNpcOption, label: e.target.value }
                                : undefined,
                            }))
                          }
                          className="w-full bg-[#0b0d0e] border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold uppercase text-stone-400 mb-1">
                          Completion Outcome Log
                        </label>
                        <input
                          type="text"
                          value={formData.worldNpcOption.action.success?.log || ''}
                          onChange={(e) =>
                            setFormData((prev) => ({
                              ...prev,
                              worldNpcOption: prev.worldNpcOption
                                ? {
                                    ...prev.worldNpcOption,
                                    action: {
                                      ...prev.worldNpcOption.action,
                                      success: {
                                        ...(prev.worldNpcOption.action.success || {}),
                                        log: e.target.value,
                                      },
                                    },
                                  }
                                : undefined,
                            }))
                          }
                          className="w-full bg-[#0b0d0e] border border-white/10 rounded-lg px-3 py-1.5 text-xs text-stone-200"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: EVENT & CHOICES */}
            {activeTab === 'EVENT' && (
              <div className="max-w-4xl space-y-5">
                <div className="bg-[#111316] border border-white/10 rounded-xl p-4 space-y-4">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-[#d9b664]">
                    Triggered Story Event
                  </h2>

                  <div>
                    <label className="block text-[10px] font-semibold uppercase text-stone-400 mb-1">
                      Event Headline
                    </label>
                    <input
                      type="text"
                      value={formData.eventTitle}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, eventTitle: e.target.value }))
                      }
                      className="w-full bg-[#0b0d0e] border border-white/10 rounded-lg px-3 py-1.5 text-sm font-serif text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold uppercase text-stone-400 mb-1">
                      Event Narrative Description
                    </label>
                    <textarea
                      rows={3}
                      value={formData.eventDescription}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, eventDescription: e.target.value }))
                      }
                      className="w-full bg-[#0b0d0e] border border-white/10 rounded-lg p-2.5 text-xs text-stone-200"
                    />
                  </div>

                  {/* Dialogue Lines */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-semibold uppercase text-stone-400">
                        NPC Dialogue Lines ({formData.eventDialogue?.length || 0})
                      </span>
                      <button
                        type="button"
                        onClick={addDialogueLine}
                        className="text-xs text-[#d9b664] hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <Plus size={12} /> Add Dialogue Line
                      </button>
                    </div>
                    {(formData.eventDialogue || []).map((lineText, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <span className="text-[10px] font-mono text-stone-500 w-7 shrink-0">
                          #{idx + 1}
                        </span>
                        <input
                          type="text"
                          value={typeof lineText === 'string' ? lineText : ''}
                          onChange={(e) =>
                            setFormData((prev) => ({
                              ...prev,
                              eventDialogue: (prev.eventDialogue || []).map((item, i) =>
                                i === idx ? e.target.value : item
                              ),
                            }))
                          }
                          placeholder="Dialogue line spoken by the envoy..."
                          className="flex-1 bg-[#0b0d0e] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-stone-200"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setFormData((prev) => ({
                              ...prev,
                              eventDialogue: (prev.eventDialogue || []).filter((_, i) => i !== idx),
                            }))
                          }
                          className="p-1.5 text-stone-500 hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Event Options */}
                <div className="bg-[#111316] border border-white/10 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[#d9b664]">
                      Player Event Choices ({formData.eventOptions.length})
                    </h3>
                    <button
                      type="button"
                      onClick={addEventOption}
                      className="px-2.5 py-1 rounded-lg bg-[#16191e] hover:bg-[#1e2229] border border-white/10 text-xs text-[#d9b664] flex items-center gap-1 cursor-pointer"
                    >
                      <Plus size={12} /> Add Choice
                    </button>
                  </div>

                  <div className="space-y-3">
                    {formData.eventOptions.map((opt, idx) => {
                      const completes = Boolean(opt.action.success?.completeStoryNodeId);
                      return (
                        <div
                          key={opt.id || idx}
                          className="p-3 rounded-xl bg-[#0b0d0e] border border-white/8 space-y-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-mono text-stone-400">
                              Choice #{idx + 1}
                            </span>
                            <button
                              type="button"
                              onClick={() => removeEventOption(idx)}
                              className="text-xs text-stone-500 hover:text-rose-400 flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 size={12} /> Remove
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[10px] uppercase text-stone-500 mb-1">
                                Button Label
                              </label>
                              <input
                                type="text"
                                value={opt.label}
                                onChange={(e) =>
                                  updateEventOption(idx, (o) => ({ ...o, label: e.target.value }))
                                }
                                className="w-full bg-[#111316] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                              />
                            </div>

                            <div>
                              <label className="block text-[10px] uppercase text-stone-500 mb-1">
                                Resolution Mode
                              </label>
                              <select
                                value={completes ? 'COMPLETE' : 'DEFER'}
                                onChange={(e) => {
                                  const mode = e.target.value;
                                  updateEventOption(idx, (o) => ({
                                    ...o,
                                    action: {
                                      ...o.action,
                                      success: {
                                        log: o.action.success?.log || 'Focus choice resolved.',
                                        ...(o.action.success || {}),
                                        completeStoryNodeId: mode === 'COMPLETE' ? formData.id : undefined,
                                      },
                                    },
                                  }));
                                }}
                                className="w-full bg-[#111316] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-stone-200"
                              >
                                <option value="COMPLETE">Completes Focus &amp; Applies World Changes</option>
                                <option value="DEFER">Keeps Focus Active (Explore World)</option>
                              </select>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
                            <label className="flex items-center gap-2 text-xs text-stone-300 cursor-pointer pb-1.5">
                              <input
                                type="checkbox"
                                checked={Boolean(opt.action.isCheck)}
                                onChange={(e) =>
                                  updateEventOption(idx, (o) => ({
                                    ...o,
                                    action: {
                                      ...o.action,
                                      isCheck: e.target.checked,
                                      checkAttribute: o.action.checkAttribute || 'cha',
                                      difficultyClass: o.action.difficultyClass || 12,
                                    },
                                  }))
                                }
                                className="accent-[#d9b664]"
                              />
                              <span>D20 Skill Check</span>
                            </label>

                            {opt.action.isCheck && (
                              <>
                                <div>
                                  <label className="block text-[10px] uppercase text-stone-500 mb-1">
                                    Attribute
                                  </label>
                                  <select
                                    value={opt.action.checkAttribute || 'cha'}
                                    onChange={(e) =>
                                      updateEventOption(idx, (o) => ({
                                        ...o,
                                        action: {
                                          ...o.action,
                                          checkAttribute: e.target.value as Attribute,
                                        },
                                      }))
                                    }
                                    className="w-full bg-[#111316] border border-white/10 rounded-lg px-2 py-1 text-xs uppercase text-stone-200"
                                  >
                                    {ATTRIBUTES.map((a) => (
                                      <option key={a} value={a}>
                                        {a.toUpperCase()}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                                <div>
                                  <label className="block text-[10px] uppercase text-stone-500 mb-1">
                                    Difficulty (DC)
                                  </label>
                                  <input
                                    type="number"
                                    min={5}
                                    max={25}
                                    value={opt.action.difficultyClass || 12}
                                    onChange={(e) =>
                                      updateEventOption(idx, (o) => ({
                                        ...o,
                                        action: {
                                          ...o.action,
                                          difficultyClass: Number(e.target.value) || 12,
                                        },
                                      }))
                                    }
                                    className="w-full bg-[#111316] border border-white/10 rounded-lg px-2 py-1 text-xs font-mono text-white"
                                  />
                                </div>
                              </>
                            )}

                            <div>
                              <label className="block text-[10px] uppercase text-stone-500 mb-1">
                                UI Trigger
                              </label>
                              <select
                                value={opt.action.success?.trigger || 'CLOSE'}
                                onChange={(e) => {
                                  const nextTrigger = e.target.value as any;
                                  const scenes = modService.getMergedNarratives();
                                  updateEventOption(idx, (o) => ({
                                    ...o,
                                    action: {
                                      ...o.action,
                                      success: {
                                        ...(o.action.success || {}),
                                        trigger: nextTrigger,
                                        ...(nextTrigger === 'CUTSCENE' && !o.action.success?.cutsceneId && scenes[0]
                                          ? { cutsceneId: scenes[0].id }
                                          : {}),
                                      },
                                    },
                                  }));
                                }}
                                className="w-full bg-[#111316] border border-white/10 rounded-lg px-2 py-1 text-xs text-stone-200"
                              >
                                <option value="CLOSE">Close / Resolve</option>
                                <option value="CUTSCENE">Trigger Cutscene</option>
                                <option value="COMBAT">Start Combat</option>
                                <option value="DEFEND">City Defense Battle</option>
                                <option value="SIEGE">City Siege Battle</option>
                                <option value="TRADE">Open Trade</option>
                                <option value="MAP">Open World Map</option>
                              </select>
                            </div>

                            <div>
                              <label className="block text-[10px] uppercase text-purple-300 mb-1">
                                Play Cutscene
                              </label>
                              <select
                                value={opt.action.success?.cutsceneId || ''}
                                onChange={(e) =>
                                  updateEventOption(idx, (o) => ({
                                    ...o,
                                    action: {
                                      ...o.action,
                                      success: {
                                        ...(o.action.success || {}),
                                        cutsceneId: e.target.value || undefined,
                                      },
                                    },
                                  }))
                                }
                                className="w-full bg-[#111316] border border-white/10 rounded-lg px-2 py-1 text-xs text-purple-200"
                              >
                                <option value="">None</option>
                                {modService.getMergedNarratives().map((scene) => (
                                  <option key={scene.id} value={scene.id}>
                                    {scene.title}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>

                          <div>
                            <label className="block text-[10px] uppercase text-stone-500 mb-1">
                              Outcome Chronicle Log
                            </label>
                            <input
                              type="text"
                              value={opt.action.success?.log || ''}
                              onChange={(e) =>
                                updateEventOption(idx, (o) => ({
                                  ...o,
                                  action: {
                                    ...o.action,
                                    success: {
                                      ...(o.action.success || {}),
                                      log: e.target.value,
                                    },
                                  },
                                }))
                              }
                              className="w-full bg-[#111316] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-stone-200"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: WORLD CHANGES & STORY FLAGS */}
            {activeTab === 'CHANGES' && (
              <div className="max-w-4xl space-y-5">
                <div className="bg-[#111316] border border-white/10 rounded-xl p-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-xs font-semibold uppercase tracking-wider text-[#d9b664]">
                        World State Mutations &amp; Faction Shifts
                      </h2>
                      <p className="text-[11px] text-stone-400">
                        Executed automatically when this Story Tree focus is completed.
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {CHANGE_KINDS.map((ck) => (
                        <button
                          key={ck.kind}
                          type="button"
                          onClick={() => addWorldChange(ck.kind)}
                          className="px-2.5 py-1 rounded-lg bg-[#16191e] hover:bg-[#1e2229] border border-white/10 text-[11px] text-stone-200 flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <Plus size={11} className="text-[#d9b664]" />
                          <span>{ck.kind.replace('_', ' ')}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {formData.worldChanges.length === 0 ? (
                    <div className="p-4 rounded-xl bg-[#0b0d0e] border border-white/6 text-xs text-stone-500">
                      No world changes configured yet. Add a mutation above so completing this focus alters locations, factions, or NPCs.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {formData.worldChanges.map((chg, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-xl bg-[#0b0d0e] border border-white/8 space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-mono text-[#d9b664]">
                              {chg.kind}
                            </span>
                            <button
                              type="button"
                              onClick={() => removeWorldChange(idx)}
                              className="text-stone-500 hover:text-rose-400 text-xs flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 size={12} /> Remove
                            </button>
                          </div>

                          {chg.kind === 'LOCATION_MUTATION' && (
                            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                              <div>
                                <label className="block text-[10px] text-stone-500 mb-0.5">
                                  Location
                                </label>
                                <select
                                  value={chg.locationId || ''}
                                  onChange={(e) =>
                                    updateWorldChange(idx, { locationId: e.target.value })
                                  }
                                  className="w-full bg-[#111316] border border-white/10 rounded px-2 py-1 text-xs text-white"
                                >
                                  {(Object.values(worldNodes) as WorldNode[]).map((loc) => (
                                    <option key={loc.id} value={loc.id}>
                                      {loc.name}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div>
                                <label className="block text-[10px] text-stone-500 mb-0.5">
                                  Stability Delta
                                </label>
                                <input
                                  type="number"
                                  value={chg.stabilityDelta ?? 0}
                                  onChange={(e) =>
                                    updateWorldChange(idx, {
                                      stabilityDelta: Number(e.target.value) || 0,
                                    })
                                  }
                                  className="w-full bg-[#111316] border border-white/10 rounded px-2 py-1 text-xs font-mono text-emerald-300"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] text-stone-500 mb-0.5">
                                  Controlling Faction
                                </label>
                                <select
                                  value={chg.controllingFaction || ''}
                                  onChange={(e) =>
                                    updateWorldChange(idx, {
                                      controllingFaction: e.target.value || undefined,
                                    })
                                  }
                                  className="w-full bg-[#111316] border border-white/10 rounded px-2 py-1 text-xs text-stone-200"
                                >
                                  <option value="">Keep Current</option>
                                  {factions.map((f) => (
                                    <option key={f.id} value={f.id}>
                                      {f.name}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>
                          )}

                          {chg.kind === 'FACTION_STANDING' && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <div>
                                <label className="block text-[10px] text-stone-500 mb-0.5">
                                  Faction
                                </label>
                                <select
                                  value={chg.factionId || ''}
                                  onChange={(e) =>
                                    updateWorldChange(idx, { factionId: e.target.value })
                                  }
                                  className="w-full bg-[#111316] border border-white/10 rounded px-2 py-1 text-xs text-white"
                                >
                                  {factions.map((f) => (
                                    <option key={f.id} value={f.id}>
                                      {f.name} ({f.id})
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div>
                                <label className="block text-[10px] text-stone-500 mb-0.5">
                                  Standing Delta (-50 to +50)
                                </label>
                                <input
                                  type="number"
                                  value={chg.standingDelta ?? 0}
                                  onChange={(e) =>
                                    updateWorldChange(idx, {
                                      standingDelta: Number(e.target.value) || 0,
                                    })
                                  }
                                  className="w-full bg-[#111316] border border-white/10 rounded px-2 py-1 text-xs font-mono text-[#d9b664]"
                                />
                              </div>
                            </div>
                          )}

                          {chg.kind === 'PLAYER_RESOURCE' && (
                            <div className="grid grid-cols-2 gap-2.5">
                              <div>
                                <label className="block text-[10px] text-stone-500 mb-0.5">
                                  Gold Delta
                                </label>
                                <input
                                  type="number"
                                  value={chg.goldDelta ?? 0}
                                  onChange={(e) =>
                                    updateWorldChange(idx, { goldDelta: Number(e.target.value) || 0 })
                                  }
                                  className="w-full bg-[#111316] border border-white/10 rounded px-2 py-1 text-xs font-mono text-[#d9b664]"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] text-stone-500 mb-0.5">
                                  XP Delta
                                </label>
                                <input
                                  type="number"
                                  value={chg.xpDelta ?? 0}
                                  onChange={(e) =>
                                    updateWorldChange(idx, { xpDelta: Number(e.target.value) || 0 })
                                  }
                                  className="w-full bg-[#111316] border border-white/10 rounded px-2 py-1 text-xs font-mono text-emerald-300"
                                />
                              </div>
                            </div>
                          )}

                          {chg.kind === 'PLAYER_FACTION' && (
                            <input
                              type="text"
                              value={chg.faction || ''}
                              onChange={(e) => updateWorldChange(idx, { faction: e.target.value })}
                              placeholder="Allegiance title (e.g., Crown Marshal)"
                              className="w-full bg-[#111316] border border-white/10 rounded px-2.5 py-1 text-xs text-white"
                            />
                          )}

                          {chg.kind === 'PLAYER_ITEM' && (
                            <div className="grid grid-cols-2 gap-2.5">
                              <input
                                type="text"
                                value={chg.itemId || ''}
                                onChange={(e) => updateWorldChange(idx, { itemId: e.target.value })}
                                placeholder="Item ID (e.g., potion_heal_minor)"
                                className="bg-[#111316] border border-white/10 rounded px-2.5 py-1 text-xs font-mono text-white"
                              />
                              <input
                                type="number"
                                min={1}
                                value={chg.quantity ?? 1}
                                onChange={(e) =>
                                  updateWorldChange(idx, {
                                    quantity: Math.max(1, Number(e.target.value) || 1),
                                  })
                                }
                                className="bg-[#111316] border border-white/10 rounded px-2.5 py-1 text-xs font-mono text-white"
                              />
                            </div>
                          )}

                          {chg.kind === 'AGENT_DIALOGUE' && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <select
                                value={chg.agentId || ''}
                                onChange={(e) => updateWorldChange(idx, { agentId: e.target.value })}
                                className="bg-[#111316] border border-white/10 rounded px-2 py-1 text-xs text-white"
                              >
                                {npcList.map((ag) => (
                                  <option key={ag.id} value={ag.id}>
                                    {ag.name} ({ag.id})
                                  </option>
                                ))}
                              </select>
                              <DelimitedTextInput
                                values={chg.dialogues}
                                onChange={(dialogues) =>
                                  updateWorldChange(idx, { dialogues })
                                }
                                delimiter="|"
                                joiner=" | "
                                placeholder="New NPC dialogue lines (separate with |)"
                                testId={`story-agent-dialogue-${idx}`}
                                className="bg-[#111316] border border-white/10 rounded px-2.5 py-1 text-xs text-stone-200"
                              />
                            </div>
                          )}

                          <div>
                            <label className="block text-[10px] text-stone-500 mb-0.5">
                              Player-Facing Summary (Shown in Chronicle &amp; Tree)
                            </label>
                            <input
                              type="text"
                              value={chg.summary}
                              onChange={(e) => updateWorldChange(idx, { summary: e.target.value })}
                              className="w-full bg-[#111316] border border-white/10 rounded px-2.5 py-1 text-xs text-stone-200"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Story Flags Granted */}
                <div className="bg-[#111316] border border-white/10 rounded-xl p-4 space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-300 flex items-center gap-1.5">
                    <Sparkles size={13} className="text-[#d9b664]" />
                    <span>Story Flags Granted (Comma-Separated)</span>
                  </h3>
                  <DelimitedTextInput
                    values={formData.storyFlagsGranted}
                    onChange={(storyFlagsGranted) =>
                      setFormData((prev) => ({
                        ...prev,
                        storyFlagsGranted,
                      }))
                    }
                    delimiter=","
                    placeholder="e.g., crown_levy_raised, northern_gate_open"
                    testId="story-flags-granted-input"
                    className="w-full bg-[#0b0d0e] border border-white/10 rounded-lg px-3 py-2 text-xs font-mono text-stone-200"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
