import React, { useState, useEffect, useMemo } from 'react';
import {
  Agent,
  EventDefinition,
  EventOption,
  ItemDefinition,
  WorldNode,
  ActionDefinition,
  Spell,
  Ability,
  QuestDefinition,
  StoryTreeNode,
  FactionDefinition
} from '../../types';
import { modService } from '../../services/modService';
import { assetService } from '../../services/assetService';
import { useGame } from '../../context/GameContext';
import {
  ArrowLeft,
  Search,
  Plus,
  Trash2,
  Edit3,
  User,
  Package,
  Map as MapIcon,
  BookOpen,
  Terminal,
  Wand2,
  Footprints,
  RotateCcw,
  CheckCircle2,
  Layers,
  ChevronRight,
  ChevronDown,
  Zap,
  Shield,
  Coins,
  Heart,
  ScrollText,
  GitBranch
} from 'lucide-react';

export type EntityCategoryTab =
  | 'storyTree'
  | 'factions'
  | 'quests'
  | 'cards'
  | 'events'
  | 'locations'
  | 'items'
  | 'actions'
  | 'spells'
  | 'skills';

interface EntityManagerProps {
  initialTab?: EntityCategoryTab;
  onBack: () => void;
  onOpenEditor: (editorCategory: string, selectedId?: string | null) => void;
}

const SWIPE_SLOT_LABELS = [
  { badge: 'Swipe Right →', color: 'text-emerald-400 border-emerald-800/60 bg-emerald-950/40' },
  { badge: 'Swipe Left ←', color: 'text-rose-400 border-rose-800/60 bg-rose-950/40' },
  { badge: 'Swipe Down ↓', color: 'text-amber-400 border-amber-800/60 bg-amber-950/40' },
  { badge: 'Swipe Up ↑', color: 'text-sky-400 border-sky-800/60 bg-sky-950/40' }
];

export const EntityManager: React.FC<EntityManagerProps> = ({
  initialTab = 'cards',
  onBack,
  onOpenEditor
}) => {
  const { actions } = useGame();
  const [activeTab, setActiveTab] = useState<EntityCategoryTab>(initialTab);
  const [search, setSearch] = useState('');
  const [cardTypeFilter, setCardTypeFilter] = useState<string>('ALL');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  // Registry state
  const [storyNodesList, setStoryNodesList] = useState<StoryTreeNode[]>([]);
  const [factionsList, setFactionsList] = useState<FactionDefinition[]>([]);
  const [questsList, setQuestsList] = useState<QuestDefinition[]>([]);
  const [agentsMap, setAgentsMap] = useState<Record<string, Agent>>({});
  const [eventsList, setEventsList] = useState<EventDefinition[]>([]);
  const [nodesMap, setNodesMap] = useState<Record<string, WorldNode>>({});
  const [itemsMap, setItemsMap] = useState<Record<string, ItemDefinition>>({});
  const [actionsMap, setActionsMap] = useState<Record<string, ActionDefinition>>({});
  const [spellsMap, setSpellsMap] = useState<Record<string, Spell>>({});
  const [abilitiesMap, setAbilitiesMap] = useState<Record<string, Ability>>({});

  // Expanded event IDs for inline card option management
  const [expandedEventId, setExpandedEventId] = useState<string | null>(null);
  // Selected card to add to a location deck
  const [deckAddSelection, setDeckAddSelection] = useState<Record<string, string>>({});

  const showToast = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => {
      setStatusMessage(prev => (prev === msg ? null : prev));
    }, 3000);
  };

  const refreshAll = () => {
    const mods = modService.loadMods();
    setStoryNodesList(modService.getMergedStoryNodes(mods));
    setFactionsList(modService.getMergedFactions(mods));
    setQuestsList(modService.getMergedQuests(mods));
    setAgentsMap(modService.getAllAgentsAndMobs(mods));
    setEventsList(modService.getMergedEvents(mods));
    setNodesMap(modService.getMergedWorldNodes(mods));
    setItemsMap(modService.getMergedItems(mods));
    setActionsMap(modService.getMergedActions(mods));
    setSpellsMap(modService.getMergedSpells(mods));
    setAbilitiesMap(modService.getMergedAbilities(mods));
    actions.reloadMods();
  };

  useEffect(() => {
    refreshAll();
  }, []);

  // --- DELETE HANDLERS ---

  const handleDeleteCard = (agent: Agent) => {
    if (agent.id === 'player') return;
    modService.deleteAgent(agent.id);
    refreshAll();
    showToast(`Removed card "${agent.name}" (${agent.id})`);
  };

  const handleDeleteEvent = (evt: EventDefinition) => {
    modService.deleteEvent(evt.id);
    refreshAll();
    showToast(`Removed event "${evt.title}"`);
  };

  const handleDeleteLocation = (node: WorldNode) => {
    if (node.id === 'crossroads') {
      showToast('Starting location (Crossroads) cannot be removed.');
      return;
    }
    modService.deleteWorldNode(node.id);
    refreshAll();
    showToast(`Removed location "${node.name}"`);
  };

  const handleDeleteItem = (item: ItemDefinition) => {
    modService.deleteItem(item.id);
    refreshAll();
    showToast(`Removed item "${item.name}"`);
  };

  const handleDeleteAction = (id: string) => {
    modService.deleteAction(id);
    refreshAll();
    showToast(`Removed action template "${id}"`);
  };

  const handleDeleteSpell = (spell: Spell) => {
    modService.deleteSpell(spell.id);
    refreshAll();
    showToast(`Removed spell "${spell.name}"`);
  };

  const handleDeleteAbility = (ability: Ability) => {
    modService.deleteAbility(ability.id);
    refreshAll();
    showToast(`Removed skill "${ability.name}"`);
  };

  const handleDeleteQuest = (quest: QuestDefinition) => {
    modService.deleteQuest(quest.id);
    refreshAll();
    showToast(`Removed quest "${quest.title}"`);
  };

  const handleDeleteStoryNode = (node: StoryTreeNode) => {
    modService.deleteStoryNode(node.id);
    refreshAll();
    showToast(`Removed story focus "${node.title}"`);
  };

  const handleDeleteFaction = (faction: FactionDefinition) => {
    modService.deleteFaction(faction.id);
    refreshAll();
    showToast(`Removed faction "${faction.name}"`);
  };

  // --- INLINE CARD OPTION MANAGEMENT (FOR EVENTS) ---

  const handleAddEventOption = (evt: EventDefinition) => {
    const newOpt: EventOption = {
      id: `opt_${Date.now()}`,
      label: 'New Card Choice',
      action: {
        id: 'act_leave',
        success: { log: 'You step away.', trigger: 'CLOSE' }
      }
    };
    const updatedEvents = eventsList.map(e =>
      e.id === evt.id ? { ...e, options: [...e.options, newOpt] } : e
    );
    modService.saveAllEvents(updatedEvents);
    refreshAll();
    showToast(`Added card option to "${evt.title}"`);
  };

  const handleRemoveEventOption = (evt: EventDefinition, optionIdx: number) => {
    const nextOptions = evt.options.filter((_, idx) => idx !== optionIdx);
    const updatedEvents = eventsList.map(e =>
      e.id === evt.id ? { ...e, options: nextOptions } : e
    );
    modService.saveAllEvents(updatedEvents);
    refreshAll();
    showToast(`Removed card option from "${evt.title}"`);
  };

  const handleUpdateEventOption = (
    evt: EventDefinition,
    optionIdx: number,
    updates: { label?: string; actionId?: string; trigger?: string; cutsceneId?: string; log?: string }
  ) => {
    const nextOptions = evt.options.map((opt, idx) => {
      if (idx !== optionIdx) return opt;
      const nextAction = { ...opt.action };
      if (updates.actionId !== undefined) {
        nextAction.id = updates.actionId;
        if (actionsMap[updates.actionId]) {
          nextAction.success = {
            ...actionsMap[updates.actionId].success,
            ...nextAction.success
          };
        }
      }
      if (updates.trigger !== undefined || updates.log !== undefined || updates.cutsceneId !== undefined) {
        nextAction.success = {
          ...(nextAction.success || {}),
          ...(updates.trigger !== undefined
            ? { trigger: (updates.trigger || undefined) as any }
            : {}),
          ...(updates.cutsceneId !== undefined
            ? { cutsceneId: updates.cutsceneId || undefined }
            : {}),
          ...(updates.log !== undefined ? { log: updates.log } : {})
        };
      }
      return {
        ...opt,
        ...(updates.label !== undefined ? { label: updates.label } : {}),
        action: nextAction
      };
    });

    const updatedEvents = eventsList.map(e =>
      e.id === evt.id ? { ...e, options: nextOptions } : e
    );
    modService.saveAllEvents(updatedEvents);
    refreshAll();
  };

  // --- INLINE LOCATION DECK MANAGEMENT ---

  const handleRemoveCardFromLocation = (node: WorldNode, agentId: string) => {
    const updatedNode: WorldNode = {
      ...node,
      presentAgentIds: node.presentAgentIds.filter(id => id !== agentId)
    };
    const nextNodes = { ...nodesMap, [node.id]: updatedNode };
    modService.saveAllWorldNodes(nextNodes);
    // Also clear locationId on agent if it was auto-linked
    const targetAgent = agentsMap[agentId];
    if (targetAgent && targetAgent.locationId === node.id) {
      modService.upsertAgent({ ...targetAgent, locationId: '' });
    }
    refreshAll();
    showToast(`Removed card from ${node.name} deck`);
  };

  const handleAddCardToLocation = (node: WorldNode) => {
    const selectedAgentId = deckAddSelection[node.id];
    if (!selectedAgentId) return;
    if (node.presentAgentIds.includes(selectedAgentId)) {
      showToast('Card is already in this location deck.');
      return;
    }
    const updatedNode: WorldNode = {
      ...node,
      presentAgentIds: [...node.presentAgentIds, selectedAgentId]
    };
    const nextNodes = { ...nodesMap, [node.id]: updatedNode };
    modService.saveAllWorldNodes(nextNodes);

    const targetAgent = agentsMap[selectedAgentId];
    if (targetAgent) {
      modService.upsertAgent({ ...targetAgent, locationId: node.id });
    }
    refreshAll();
    showToast(`Added "${targetAgent?.name || selectedAgentId}" to ${node.name}`);
  };

  const handleResetAllMods = () => {
    modService.resetAllMods();
    setConfirmReset(false);
    refreshAll();
    showToast('All entities and cards restored to factory defaults.');
  };

  // --- FILTERED LISTS ---

  const cardsArray = useMemo(() => {
    return (Object.values(agentsMap) as Agent[])
      .filter(a => a.id !== 'player')
      .filter(a => (cardTypeFilter === 'ALL' ? true : a.type === cardTypeFilter))
      .filter(
        a =>
          a.name.toLowerCase().includes(search.toLowerCase()) ||
          a.id.toLowerCase().includes(search.toLowerCase()) ||
          a.role.toLowerCase().includes(search.toLowerCase())
      );
  }, [agentsMap, cardTypeFilter, search]);

  const filteredEvents = useMemo(() => {
    return eventsList.filter(
      e =>
        e.title.toLowerCase().includes(search.toLowerCase()) ||
        e.id.toLowerCase().includes(search.toLowerCase()) ||
        e.description.toLowerCase().includes(search.toLowerCase())
    );
  }, [eventsList, search]);

  const filteredLocations = useMemo(() => {
    return (Object.values(nodesMap) as WorldNode[]).filter(
      n =>
        n.name.toLowerCase().includes(search.toLowerCase()) ||
        n.id.toLowerCase().includes(search.toLowerCase()) ||
        n.type.toLowerCase().includes(search.toLowerCase())
    );
  }, [nodesMap, search]);

  const filteredItems = useMemo(() => {
    return (Object.values(itemsMap) as ItemDefinition[]).filter(
      i =>
        i.name.toLowerCase().includes(search.toLowerCase()) ||
        i.id.toLowerCase().includes(search.toLowerCase()) ||
        i.type.toLowerCase().includes(search.toLowerCase())
    );
  }, [itemsMap, search]);

  const filteredActions = useMemo(() => {
    return (Object.values(actionsMap) as ActionDefinition[]).filter(
      a =>
        a.id.toLowerCase().includes(search.toLowerCase()) ||
        (a.success?.log || '').toLowerCase().includes(search.toLowerCase()) ||
        (a.success?.trigger || '').toLowerCase().includes(search.toLowerCase())
    );
  }, [actionsMap, search]);

  const filteredSpells = useMemo(() => {
    return (Object.values(spellsMap) as Spell[]).filter(
      s =>
        s.name.toLowerCase().includes(search.toLowerCase()) ||
        s.id.toLowerCase().includes(search.toLowerCase())
    );
  }, [spellsMap, search]);

  const filteredSkills = useMemo(() => {
    return (Object.values(abilitiesMap) as Ability[]).filter(
      a =>
        a.name.toLowerCase().includes(search.toLowerCase()) ||
        a.id.toLowerCase().includes(search.toLowerCase())
    );
  }, [abilitiesMap, search]);

  const filteredQuests = useMemo(() => {
    return questsList.filter(
      q =>
        q.title.toLowerCase().includes(search.toLowerCase()) ||
        q.id.toLowerCase().includes(search.toLowerCase()) ||
        q.summary.toLowerCase().includes(search.toLowerCase())
    );
  }, [questsList, search]);

  const filteredStoryNodes = useMemo(() => {
    return storyNodesList.filter(
      n =>
        n.title.toLowerCase().includes(search.toLowerCase()) ||
        n.id.toLowerCase().includes(search.toLowerCase()) ||
        n.branch.toLowerCase().includes(search.toLowerCase())
    );
  }, [storyNodesList, search]);

  const filteredFactions = useMemo(() => {
    return factionsList.filter(
      f =>
        f.name.toLowerCase().includes(search.toLowerCase()) ||
        f.id.toLowerCase().includes(search.toLowerCase()) ||
        f.motto.toLowerCase().includes(search.toLowerCase())
    );
  }, [factionsList, search]);

  const tabs: {
    id: EntityCategoryTab;
    label: string;
    count: number;
    icon: React.ReactNode;
    editorKey: string;
  }[] = [
    {
      id: 'storyTree',
      label: 'Story Tree',
      count: storyNodesList.length,
      icon: <GitBranch size={15} />,
      editorKey: 'storyTree'
    },
    {
      id: 'factions',
      label: 'Factions',
      count: factionsList.length,
      icon: <Shield size={15} />,
      editorKey: 'factions'
    },
    {
      id: 'quests',
      label: 'Side Quests',
      count: questsList.length,
      icon: <ScrollText size={15} />,
      editorKey: 'quests'
    },
    {
      id: 'cards',
      label: 'Cards (NPCs & Mobs)',
      count: (Object.values(agentsMap) as Agent[]).filter(a => a.id !== 'player').length,
      icon: <User size={15} />,
      editorKey: 'agents'
    },
    {
      id: 'events',
      label: 'Action Templates',
      count: eventsList.length,
      icon: <BookOpen size={15} />,
      editorKey: 'events'
    },
    {
      id: 'locations',
      label: 'Locations & Decks',
      count: Object.keys(nodesMap).length,
      icon: <MapIcon size={15} />,
      editorKey: 'world'
    },
    {
      id: 'items',
      label: 'Items & Gear',
      count: Object.keys(itemsMap).length,
      icon: <Package size={15} />,
      editorKey: 'items'
    },
    {
      id: 'actions',
      label: 'Card Actions',
      count: Object.keys(actionsMap).length,
      icon: <Terminal size={15} />,
      editorKey: 'actions'
    },
    {
      id: 'spells',
      label: 'Spells',
      count: Object.keys(spellsMap).length,
      icon: <Wand2 size={15} />,
      editorKey: 'spells'
    },
    {
      id: 'skills',
      label: 'Combat Skills',
      count: Object.keys(abilitiesMap).length,
      icon: <Footprints size={15} />,
      editorKey: 'skills'
    }
  ];

  const currentTabConfig = tabs.find(t => t.id === activeTab)!;

  return (
    <div className="flex flex-col h-full bg-[#0b0d0e] text-stone-200 overflow-hidden">
      {/* Top Bar */}
      <div className="px-4 py-3 border-b border-white/10 bg-[#111316] flex flex-wrap justify-between items-center gap-3 shrink-0 z-10">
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
              <Layers size={17} className="text-[#d9b664]" /> Entity &amp; Framework Registry
            </h1>
            <p className="text-[11px] text-stone-400">
              Inspect, add, edit, or remove Story Tree nodes, factions, quests, cards, items, and locations
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {statusMessage && (
            <div className="flex items-center gap-1.5 bg-emerald-950/90 border border-emerald-500/40 text-emerald-300 px-3 py-1.5 rounded-lg text-xs font-medium">
              <CheckCircle2 size={14} />
              <span>{statusMessage}</span>
            </div>
          )}

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#16191e] hover:bg-[#1e2229] text-stone-300 border border-white/10 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap"
              title="Restore all deleted or modified entities to default"
            >
              <RotateCcw size={13} /> Reset Defaults
            </button>
          ) : (
            <div className="flex items-center gap-1.5 bg-rose-950/80 border border-rose-500/40 px-2.5 py-1 rounded-lg">
              <span className="text-[11px] text-rose-200 font-semibold">Reset all mods?</span>
              <button
                type="button"
                onClick={handleResetAllMods}
                className="px-2 py-0.5 bg-rose-600 hover:bg-rose-500 text-white rounded text-[10px] font-semibold uppercase cursor-pointer"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-2 py-0.5 bg-[#16191e] text-stone-300 rounded text-[10px] uppercase cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => onOpenEditor(currentTabConfig.editorKey, '__NEW__')}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#d9b664] hover:bg-[#e5c77e] text-[#0b0d0e] font-semibold text-xs cursor-pointer transition-colors whitespace-nowrap"
          >
            <Plus size={14} /> Add {currentTabConfig.label.split(' ')[0]}
          </button>
        </div>
      </div>

      {/* Category Tabs */}
      <div className="px-4 py-2 bg-stone-900/70 border-b border-stone-800 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
        {tabs.map(tab => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all border ${
                active
                  ? 'bg-rpg-gold/15 text-rpg-gold border-rpg-gold/60 shadow-sm'
                  : 'bg-stone-900 text-stone-400 border-stone-800 hover:text-stone-200 hover:bg-stone-800'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              <span
                className={`px-1.5 py-0.2 rounded text-[10px] font-mono ${
                  active ? 'bg-rpg-gold/20 text-rpg-gold' : 'bg-stone-800 text-stone-400'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search & Filter Bar */}
      <div className="px-4 py-2.5 bg-stone-950 border-b border-stone-800/80 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-500" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder={`Search ${currentTabConfig.label.toLowerCase()} by name, ID, role...`}
            className="w-full bg-stone-900 border border-stone-800 focus:border-rpg-gold rounded-lg pl-8 pr-3 py-1.5 text-xs text-white outline-none"
          />
        </div>

        {activeTab === 'cards' && (
          <div className="flex items-center gap-1">
            {['ALL', 'NPC', 'MONSTER', 'CITY'].map(type => (
              <button
                key={type}
                type="button"
                onClick={() => setCardTypeFilter(type)}
                className={`px-2.5 py-1 rounded text-[11px] font-bold uppercase border transition-colors ${
                  cardTypeFilter === type
                    ? 'bg-stone-800 text-white border-stone-600'
                    : 'bg-stone-900/50 text-stone-500 border-stone-800 hover:text-stone-300'
                }`}
              >
                {type}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto p-4 md:p-6">
        {/* 1. CARDS: NPCS & MOBS */}
        {activeTab === 'cards' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {cardsArray.map(agent => {
              const locName = nodesMap[agent.locationId]?.name || agent.locationId || 'Spawn Pool';
              const isHostile =
                agent.type === 'MONSTER' ||
                agent.factions?.includes('monsters') ||
                agent.factions?.includes('bandits');

              return (
                <div
                  key={agent.id}
                  className="bg-stone-900 border border-stone-800 hover:border-stone-700 rounded-xl overflow-hidden flex flex-col shadow-lg transition-all"
                >
                  <div className="flex items-center gap-3 p-3 border-b border-stone-800/80 bg-stone-950/60">
                    <div
                      className={`w-14 h-14 rounded-lg overflow-hidden border-2 shrink-0 bg-stone-900 ${
                        isHostile ? 'border-red-800/80' : 'border-amber-700/60'
                      }`}
                    >
                      <img
                        src={assetService.getAvatarUrl(agent.icon)}
                        alt={agent.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded border ${
                            isHostile
                              ? 'bg-red-950/80 text-red-300 border-red-800/60'
                              : 'bg-emerald-950/80 text-emerald-300 border-emerald-800/60'
                          }`}
                        >
                          {agent.type}
                        </span>
                        <span className="text-[10px] font-bold uppercase text-stone-400">
                          {agent.role}
                        </span>
                      </div>
                      <h3 className="font-serif font-bold text-sm text-white truncate mt-0.5">
                        {agent.name}
                      </h3>
                      <div className="text-[10px] font-mono text-stone-500 truncate">{agent.id}</div>
                    </div>
                  </div>

                  <div className="p-3 flex-1 flex flex-col justify-between gap-3 text-xs">
                    <div className="grid grid-cols-3 gap-2 bg-stone-950/80 p-2 rounded-lg border border-stone-800/60 text-center">
                      <div>
                        <div className="text-[9px] text-stone-500 uppercase">HP</div>
                        <div className="font-bold text-red-400 flex items-center justify-center gap-0.5">
                          <Heart size={10} /> {agent.stats.maxHp}
                        </div>
                      </div>
                      <div>
                        <div className="text-[9px] text-stone-500 uppercase">AC / Lvl</div>
                        <div className="font-bold text-stone-200 flex items-center justify-center gap-0.5">
                          <Shield size={10} /> {agent.stats.ac} · L{agent.level}
                        </div>
                      </div>
                      <div>
                        <div className="text-[9px] text-stone-500 uppercase">Gold</div>
                        <div className="font-bold text-amber-400 flex items-center justify-center gap-0.5">
                          <Coins size={10} /> {agent.gold}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-stone-400">
                      <span className="text-stone-500">Deck Location:</span>
                      <span className="font-bold text-stone-300 truncate max-w-[140px]">
                        {locName}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 pt-1 border-t border-stone-800/80">
                      <button
                        type="button"
                        onClick={() => onOpenEditor('agents', agent.id)}
                        className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-bold transition-colors"
                      >
                        <Edit3 size={13} /> Edit Card
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCard(agent)}
                        className="px-2.5 py-1.5 rounded-lg bg-red-950/60 hover:bg-red-900/80 text-red-300 border border-red-900/60 text-xs font-bold flex items-center gap-1 transition-colors"
                        title="Remove Card"
                      >
                        <Trash2 size={13} /> Remove
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* 2. CARD EVENTS & SWIPE OPTIONS */}
        {activeTab === 'events' && (
          <div className="space-y-3 max-w-5xl mx-auto">
            {filteredEvents.map(evt => {
              const isExpanded = expandedEventId === evt.id;
              return (
                <div
                  key={evt.id}
                  className="bg-stone-900 border border-stone-800 rounded-xl overflow-hidden shadow-md"
                >
                  <div className="p-4 flex flex-wrap items-center justify-between gap-3 bg-stone-900">
                    <div
                      className="flex items-center gap-3 cursor-pointer flex-1 min-w-[220px]"
                      onClick={() => setExpandedEventId(isExpanded ? null : evt.id)}
                    >
                      <button
                        type="button"
                        className="p-1.5 rounded-lg bg-stone-950 border border-stone-800 text-rpg-gold"
                      >
                        {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                      </button>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-serif font-bold text-base text-white">{evt.title}</h3>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-stone-950 text-rpg-gold border border-stone-800">
                            Priority {evt.priority}
                          </span>
                          <span className="text-[10px] font-mono text-stone-500">{evt.id}</span>
                        </div>
                        <p className="text-xs text-stone-400 mt-0.5 line-clamp-1">
                          {evt.description}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setExpandedEventId(isExpanded ? null : evt.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs font-bold text-stone-300 flex items-center gap-1.5"
                      >
                        <Zap size={13} className="text-rpg-gold" />
                        <span>{evt.options.length} Card Options</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenEditor('events', evt.id)}
                        className="px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs font-bold text-white flex items-center gap-1.5"
                      >
                        <Edit3 size={13} /> Full Editor
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteEvent(evt)}
                        className="px-2.5 py-1.5 rounded-lg bg-red-950/60 hover:bg-red-900/80 text-red-300 border border-red-900/50 text-xs font-bold flex items-center gap-1"
                      >
                        <Trash2 size={13} /> Remove
                      </button>
                    </div>
                  </div>

                  {/* Card Swipe Options Panel */}
                  <div className="px-4 pb-4 pt-2 border-t border-stone-800/80 bg-stone-950/50">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                        Card Swipe Options (Right / Left / Down / Up)
                      </span>
                      <button
                        type="button"
                        onClick={() => handleAddEventOption(evt)}
                        className="text-xs font-bold text-emerald-400 hover:text-emerald-300 flex items-center gap-1 bg-emerald-950/40 border border-emerald-800/60 px-2.5 py-1 rounded-lg"
                      >
                        <Plus size={12} /> Add Card Option
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {evt.options.map((opt, idx) => {
                        const slotMeta = SWIPE_SLOT_LABELS[idx] || {
                          badge: `Option #${idx + 1}`,
                          color: 'text-stone-400 border-stone-700 bg-stone-900'
                        };
                        return (
                          <div
                            key={opt.id || idx}
                            className="p-2.5 rounded-lg bg-stone-900 border border-stone-800 flex flex-col gap-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${slotMeta.color}`}
                              >
                                {slotMeta.badge}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleRemoveEventOption(evt, idx)}
                                className="text-stone-500 hover:text-red-400 text-[11px] flex items-center gap-1"
                                title="Remove this card option"
                              >
                                <Trash2 size={12} /> Remove Option
                              </button>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              <div>
                                <label className="block text-[9px] uppercase font-bold text-stone-500 mb-0.5">
                                  Option Label
                                </label>
                                <input
                                  type="text"
                                  value={opt.label}
                                  onChange={e =>
                                    handleUpdateEventOption(evt, idx, { label: e.target.value })
                                  }
                                  className="w-full bg-stone-950 border border-stone-800 rounded px-2 py-1 text-xs font-bold text-white"
                                />
                              </div>

                              <div>
                                <label className="block text-[9px] uppercase font-bold text-stone-500 mb-0.5">
                                  Action Template / Trigger
                                </label>
                                <select
                                  value={opt.action?.id || ''}
                                  onChange={e =>
                                    handleUpdateEventOption(evt, idx, { actionId: e.target.value })
                                  }
                                  className="w-full bg-stone-950 border border-stone-800 rounded px-2 py-1 text-xs font-mono text-amber-300"
                                >
                                  {!actionsMap[opt.action?.id] && (
                                    <option value={opt.action?.id}>{opt.action?.id}</option>
                                  )}
                                  {Object.keys(actionsMap).map(actId => (
                                    <option key={actId} value={actId}>
                                      {actId}
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div>
                                <label className="block text-[9px] uppercase font-bold text-purple-300 mb-0.5">
                                  Trigger Cutscene
                                </label>
                                <select
                                  value={opt.action?.success?.cutsceneId || ''}
                                  onChange={e =>
                                    handleUpdateEventOption(evt, idx, {
                                      cutsceneId: e.target.value,
                                      ...(e.target.value && !opt.action?.success?.trigger
                                        ? { trigger: 'CUTSCENE' }
                                        : {}),
                                    })
                                  }
                                  className="w-full bg-stone-950 border border-stone-800 rounded px-2 py-1 text-xs text-purple-200"
                                >
                                  <option value="">None</option>
                                  {modService.getMergedNarratives().map(scene => (
                                    <option key={scene.id} value={scene.id}>
                                      {scene.title}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* 3. LOCATIONS & LOCATION CARD DECKS */}
        {activeTab === 'locations' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filteredLocations.map(node => {
              const presentCards = (node.presentAgentIds || [])
                .filter(id => id !== 'player')
                .map(id => agentsMap[id])
                .filter(Boolean);
              const availableToAdd = (Object.values(agentsMap) as Agent[]).filter(
                a => a.id !== 'player' && !node.presentAgentIds.includes(a.id)
              );

              return (
                <div
                  key={node.id}
                  className="bg-stone-900 border border-stone-800 rounded-xl p-4 flex flex-col justify-between gap-4 shadow-lg"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-stone-950 text-rpg-gold border border-stone-800">
                            {node.type}
                          </span>
                          <span className="text-[10px] font-mono text-stone-500">{node.id}</span>
                        </div>
                        <h3 className="text-base font-serif font-bold text-white mt-1">
                          {node.name}
                        </h3>
                        <p className="text-xs text-stone-400 mt-0.5">{node.description}</p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onOpenEditor('world', node.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs font-bold text-white flex items-center gap-1"
                        >
                          <Edit3 size={12} /> Edit
                        </button>
                        {node.id !== 'crossroads' && (
                          <button
                            type="button"
                            onClick={() => handleDeleteLocation(node)}
                            className="px-2.5 py-1.5 rounded-lg bg-red-950/60 hover:bg-red-900/80 text-red-300 border border-red-900/50 text-xs font-bold flex items-center gap-1"
                          >
                            <Trash2 size={12} /> Remove
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Cards in this Location Deck */}
                    <div className="mt-3 pt-3 border-t border-stone-800">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                          Cards in Location Deck ({presentCards.length})
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-2 mb-3">
                        {presentCards.map(card => (
                          <div
                            key={card.id}
                            className="flex items-center gap-2 bg-stone-950 border border-stone-800 rounded-lg px-2.5 py-1 text-xs"
                          >
                            <img
                              src={assetService.getAvatarUrl(card.icon)}
                              alt={card.name}
                              className="w-5 h-5 rounded object-cover"
                            />
                            <span className="font-bold text-stone-200">{card.name}</span>
                            <span className="text-[9px] uppercase text-stone-500">{card.type}</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveCardFromLocation(node, card.id)}
                              className="text-stone-500 hover:text-red-400 ml-1"
                              title="Remove card from this location deck"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        ))}
                        {presentCards.length === 0 && (
                          <span className="text-xs text-stone-500 italic">
                            No fixed cards in deck (uses procedural spawn table).
                          </span>
                        )}
                      </div>

                      {/* Add card to location deck */}
                      <div className="flex items-center gap-2">
                        <select
                          value={deckAddSelection[node.id] || ''}
                          onChange={e =>
                            setDeckAddSelection(prev => ({ ...prev, [node.id]: e.target.value }))
                          }
                          className="flex-1 bg-stone-950 border border-stone-800 rounded-lg px-2.5 py-1.5 text-xs text-stone-300"
                        >
                          <option value="">Select a Card (NPC / Mob) to add to deck...</option>
                          {availableToAdd.map(a => (
                            <option key={a.id} value={a.id}>
                              {a.name} ({a.type} · {a.role})
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => handleAddCardToLocation(node)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-900/50 hover:bg-emerald-800/70 text-emerald-300 border border-emerald-800/60 text-xs font-bold flex items-center gap-1"
                        >
                          <Plus size={13} /> Add to Deck
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* 4. ITEMS & GEAR */}
        {activeTab === 'items' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {filteredItems.map(item => (
              <div
                key={item.id}
                className="bg-stone-900 border border-stone-800 rounded-xl p-3.5 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-stone-950 text-stone-300 border border-stone-800">
                        {item.type} · {item.rarity}
                      </span>
                      <h3 className="font-serif font-bold text-sm text-white mt-1">{item.name}</h3>
                      <div className="text-[10px] font-mono text-stone-500">{item.id}</div>
                    </div>
                    <span className="text-xs font-mono font-bold text-amber-400">
                      {item.value}g
                    </span>
                  </div>
                  <p className="text-xs text-stone-400 mt-2 line-clamp-2">{item.description}</p>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-stone-800">
                  <button
                    type="button"
                    onClick={() => onOpenEditor('items', item.id)}
                    className="flex-1 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs font-bold text-white flex items-center justify-center gap-1"
                  >
                    <Edit3 size={12} /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteItem(item)}
                    className="px-2.5 py-1.5 rounded-lg bg-red-950/60 hover:bg-red-900/80 text-red-300 border border-red-900/50 text-xs font-bold flex items-center gap-1"
                  >
                    <Trash2 size={12} /> Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 5. ACTIONS */}
        {activeTab === 'actions' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredActions.map(act => (
              <div
                key={act.id}
                className="bg-stone-900 border border-stone-800 rounded-xl p-3.5 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-xs text-amber-400">{act.id}</span>
                    {act.success?.trigger && (
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-blue-950 text-blue-300 border border-blue-800">
                        Trigger: {act.success.trigger}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-stone-300 mt-2 italic">
                    "{act.success?.log || 'No log message'}"
                  </p>
                  {act.isCheck && (
                    <div className="text-[10px] text-amber-300 mt-1 uppercase font-bold">
                      Skill Check: {act.checkAttribute} DC {act.difficultyClass}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-stone-800">
                  <button
                    type="button"
                    onClick={() => onOpenEditor('actions', act.id)}
                    className="flex-1 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs font-bold text-white flex items-center justify-center gap-1"
                  >
                    <Edit3 size={12} /> Edit Action
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteAction(act.id)}
                    className="px-2.5 py-1.5 rounded-lg bg-red-950/60 hover:bg-red-900/80 text-red-300 border border-red-900/50 text-xs font-bold flex items-center gap-1"
                  >
                    <Trash2 size={12} /> Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 6. SPELLS */}
        {activeTab === 'spells' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {filteredSpells.map(spell => (
              <div
                key={spell.id}
                className="bg-stone-900 border border-stone-800 rounded-xl p-3.5 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2.5">
                    <span className="text-2xl">{spell.icon}</span>
                    <div>
                      <h3 className="font-serif font-bold text-sm text-white">{spell.name}</h3>
                      <div className="text-[10px] font-mono text-stone-500">{spell.id}</div>
                    </div>
                  </div>
                  <p className="text-xs text-stone-400 mt-2">{spell.description}</p>
                  {spell.damage && (
                    <div className="text-[11px] font-bold text-red-400 mt-1">
                      Damage: {spell.damage} ({spell.damageType})
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-stone-800">
                  <button
                    type="button"
                    onClick={() => onOpenEditor('spells', spell.id)}
                    className="flex-1 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs font-bold text-white flex items-center justify-center gap-1"
                  >
                    <Edit3 size={12} /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteSpell(spell)}
                    className="px-2.5 py-1.5 rounded-lg bg-red-950/60 hover:bg-red-900/80 text-red-300 border border-red-900/50 text-xs font-bold flex items-center gap-1"
                  >
                    <Trash2 size={12} /> Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 7. COMBAT SKILLS */}
        {activeTab === 'skills' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {filteredSkills.map(ability => (
              <div
                key={ability.id}
                className="bg-stone-900 border border-stone-800 rounded-xl p-3.5 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2.5">
                    <span className="text-2xl">{ability.icon}</span>
                    <div>
                      <h3 className="font-serif font-bold text-sm text-white">{ability.name}</h3>
                      <div className="text-[10px] font-mono text-stone-500">{ability.id}</div>
                    </div>
                  </div>
                  <p className="text-xs text-stone-400 mt-2">{ability.description}</p>
                  {ability.damage && (
                    <div className="text-[11px] font-bold text-orange-400 mt-1">
                      Damage: {ability.damage} ({ability.damageType})
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-stone-800">
                  <button
                    type="button"
                    onClick={() => onOpenEditor('skills', ability.id)}
                    className="flex-1 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs font-bold text-white flex items-center justify-center gap-1"
                  >
                    <Edit3 size={12} /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteAbility(ability)}
                    className="px-2.5 py-1.5 rounded-lg bg-red-950/60 hover:bg-red-900/80 text-red-300 border border-red-900/50 text-xs font-bold flex items-center gap-1"
                  >
                    <Trash2 size={12} /> Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 8. QUESTS & CAMPAIGNS */}
        {activeTab === 'quests' && (
          <div className="space-y-4 max-w-5xl mx-auto">
            {filteredQuests.map(quest => (
              <div
                key={quest.id}
                className="bg-stone-900 border border-stone-800 rounded-2xl p-4 shadow-lg space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <img
                      src={assetService.getAvatarUrl(quest.starterCard.icon)}
                      alt={quest.title}
                      className="w-14 h-14 rounded-xl object-cover border-2 border-rpg-gold shrink-0"
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-amber-950 text-rpg-gold border border-amber-700/60">
                          {quest.steps.length} Quest Cards
                        </span>
                        <span className="text-[10px] font-mono text-stone-400">{quest.id}</span>
                        <span className="text-[10px] font-mono text-amber-300">
                          Reward: +{quest.rewards.gold}g · +{quest.rewards.xp} XP
                        </span>
                      </div>
                      <h3 className="text-base font-serif font-bold text-white mt-0.5">
                        {quest.title}
                      </h3>
                      <p className="text-xs text-stone-300 mt-0.5">{quest.summary}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenEditor('quests', quest.id)}
                      className="px-3 py-1.5 rounded-lg bg-rpg-gold hover:bg-amber-400 text-stone-950 text-xs font-bold flex items-center gap-1.5"
                    >
                      <Edit3 size={13} /> Edit Quest & Steps
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteQuest(quest)}
                      className="px-2.5 py-1.5 rounded-lg bg-red-950/60 hover:bg-red-900/80 text-red-300 border border-red-900/50 text-xs font-bold flex items-center gap-1"
                    >
                      <Trash2 size={13} /> Remove
                    </button>
                  </div>
                </div>

                {/* Ordered Steps Preview */}
                <div className="pt-2 border-t border-stone-800/80">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-2">
                    Starter Card: "{quest.starterCard.title}" ({quest.starterCard.acceptLabel} /{' '}
                    {quest.starterCard.refuseLabel}) → Ordered Steps:
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                    {quest.steps.map((step, idx) => (
                      <div
                        key={step.id || idx}
                        className="p-2 rounded-lg bg-stone-950 border border-stone-800 text-xs flex flex-col justify-between gap-1"
                      >
                        <div className="flex items-center justify-between text-[10px] font-mono text-rpg-gold">
                          <span>Step {idx + 1}</span>
                          <span>{step.interactionType}</span>
                        </div>
                        <div className="font-bold text-stone-200 truncate" title={step.title}>
                          {step.title}
                        </div>
                        <div className="text-[10px] text-stone-400 truncate" title={step.targetName}>
                          {step.targetName}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 9. STORY TREE FOCUSES */}
        {activeTab === 'storyTree' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 max-w-6xl mx-auto">
            {filteredStoryNodes.map((node) => (
              <div
                key={node.id}
                className="bg-[#111316] border border-white/10 rounded-xl p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-stone-400">
                    <span className="text-[#d9b664]">{node.branch}</span>
                    <span>
                      Tier {node.tier} · Col {node.col}
                    </span>
                  </div>
                  <h3 className="font-serif font-semibold text-sm text-[#f3efe7] mt-1">
                    {node.title}
                  </h3>
                  <p className="text-xs text-stone-400 mt-1 line-clamp-2">{node.summary}</p>
                  <div className="text-[10px] font-mono text-stone-500 mt-2">
                    Location: {nodesMap[node.locationId]?.name || node.locationId} ·{' '}
                    {node.worldChanges.length} world changes
                  </div>
                </div>
                <div className="flex items-center gap-2 pt-2 border-t border-white/8">
                  <button
                    type="button"
                    onClick={() => onOpenEditor('storyTree', node.id)}
                    className="flex-1 py-1.5 rounded-lg bg-[#16191e] hover:bg-[#1e2229] text-xs font-medium text-stone-100 flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Edit3 size={12} /> Edit Focus
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteStoryNode(node)}
                    className="px-2.5 py-1.5 rounded-lg bg-rose-950/50 hover:bg-rose-900/70 text-rose-300 border border-rose-500/30 text-xs font-medium flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 size={12} /> Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 10. FACTIONS */}
        {activeTab === 'factions' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 max-w-6xl mx-auto">
            {filteredFactions.map((faction) => (
              <div
                key={faction.id}
                className="bg-[#111316] border border-white/10 rounded-xl p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: faction.accentColor }}
                      />
                      <span className="text-[11px] font-mono text-stone-400">{faction.id}</span>
                    </div>
                    <span className="text-[11px] font-mono text-[#d9b664] tabular-nums">
                      Start {faction.startingStanding > 0 ? `+${faction.startingStanding}` : faction.startingStanding}
                    </span>
                  </div>
                  <h3 className="font-serif font-semibold text-sm text-[#f3efe7] mt-1">
                    {faction.name}
                  </h3>
                  <p className="text-xs italic text-stone-400 mt-0.5">“{faction.motto}”</p>
                  <p className="text-xs text-stone-400 mt-1.5 line-clamp-2">{faction.description}</p>
                </div>
                <div className="flex items-center gap-2 pt-2 border-t border-white/8">
                  <button
                    type="button"
                    onClick={() => onOpenEditor('factions', faction.id)}
                    className="flex-1 py-1.5 rounded-lg bg-[#16191e] hover:bg-[#1e2229] text-xs font-medium text-stone-100 flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Edit3 size={12} /> Edit Faction
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteFaction(faction)}
                    className="px-2.5 py-1.5 rounded-lg bg-rose-950/50 hover:bg-rose-900/70 text-rose-300 border border-rose-500/30 text-xs font-medium flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 size={12} /> Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
