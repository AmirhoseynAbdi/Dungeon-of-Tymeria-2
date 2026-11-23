import React, { useMemo, useRef, useState } from 'react';
import {
  User,
  Package,
  Map,
  Book,
  Swords,
  Skull,
  ArrowLeft,
  PlayCircle,
  Footprints,
  Layers,
  ChevronRight,
  ScrollText,
  GitBranch,
  Shield,
  Download,
  Upload,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { modService } from '../../services/modService';
import { useGame } from '../../context/GameContext';
import { Agent } from '../../types';

interface EditorDashboardProps {
  onSelectCategory: (category: string) => void;
  onExit: () => void;
}

export const EditorDashboard: React.FC<EditorDashboardProps> = ({
  onSelectCategory,
  onExit,
}) => {
  const { actions } = useGame();
  const [refreshTick, setRefreshTick] = useState(0);
  const [packFeedback, setPackFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const showFeedback = (ok: boolean, text: string) => {
    setPackFeedback({ ok, text });
    setTimeout(() => {
      setPackFeedback((prev) => (prev?.text === text ? null : prev));
    }, 4000);
  };

  const counts = useMemo(() => {
    const mods = modService.loadMods();
    const storyTree = modService.getMergedStoryNodes(mods).length;
    const factions = modService.getMergedFactions(mods).length;
    const agents = (Object.values(modService.getAllAgentsAndMobs(mods)) as Agent[]).filter(
      (a) => a.id !== 'player'
    ).length;
    const items = Object.keys(modService.getMergedItems(mods)).length;
    const world = Object.keys(modService.getMergedWorldNodes(mods)).length;
    const actionsCount = Object.keys(modService.getMergedActions(mods)).length;
    const events = modService.getMergedEvents(mods).length;
    const quests = modService.getMergedQuests(mods).length;
    const spells = Object.keys(modService.getMergedSpells(mods)).length;
    const skills = Object.keys(modService.getMergedAbilities(mods)).length;
    const bestiary = Object.keys(modService.getMergedMobs(mods)).length;
    const spawnLocations = Object.keys(modService.getMergedSpawnTable(mods)).length;

    return {
      storyTree,
      factions,
      agents,
      items,
      world,
      actions: actionsCount,
      events,
      quests,
      spells,
      skills,
      bestiary,
      spawnLocations,
      total:
        storyTree +
        factions +
        agents +
        items +
        world +
        actionsCount +
        events +
        quests +
        spells +
        skills +
        bestiary,
    };
  }, [refreshTick]);

  const handleExportPack = () => {
    try {
      const pack = modService.exportModPack();
      const json = JSON.stringify(pack, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `dungeon-agent-realm-pack-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showFeedback(true, 'Exported Realm Pack (.json) successfully.');
    } catch {
      showFeedback(false, 'Failed to export Realm Pack.');
    }
  };

  const handleImportPackFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const res = modService.importModPack(content);
      if (res.ok) {
        actions.reloadMods();
        setRefreshTick((t) => t + 1);
        showFeedback(true, res.summary || 'Imported Realm Pack.');
      } else {
        showFeedback(false, res.error || 'Invalid Realm Pack JSON.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const categories = [
    {
      id: 'storyTree',
      label: 'Story Tree Focuses',
      count: counts.storyTree,
      icon: <GitBranch size={24} />,
      desc: 'Author strategic focus branches, prerequisites, live events, and world mutations',
    },
    {
      id: 'factions',
      label: 'Factions & Diplomacy',
      count: counts.factions,
      icon: <Shield size={24} />,
      desc: 'Configure realm powers, mottos, starting standings, envoys, and rivalries',
    },
    {
      id: 'bestiary',
      label: 'Bestiary & AI',
      count: counts.bestiary,
      icon: <Skull size={24} />,
      desc: 'Create monster templates with stats, loot tables, and combat intent telegraphs',
    },
    {
      id: 'quests',
      label: 'Side Quests & Impact',
      count: counts.quests,
      icon: <ScrollText size={24} />,
      desc: 'Design Quest Starter Cards, multi-step storylines, and live world/faction impacts',
    },
    {
      id: 'agents',
      label: 'Cards: NPCs & Mobs',
      count: counts.agents,
      icon: <User size={24} />,
      desc: 'Browse, create, edit & remove NPCs, Monsters & Landmarks',
    },
    {
      id: 'events',
      label: 'Card Events & Options',
      count: counts.events,
      icon: <Book size={24} />,
      desc: 'Manage encounter dialogs & directional card swipe options',
    },
    {
      id: 'world',
      label: 'Locations & Decks',
      count: counts.world,
      icon: <Map size={24} />,
      desc: 'Edit map locations, controlling factions, connections & location card decks',
    },
    {
      id: 'items',
      label: 'Items & Gear',
      count: counts.items,
      icon: <Package size={24} />,
      desc: 'Add, edit & remove weapons, armor, potions & loot',
    },
    {
      id: 'actions',
      label: 'Action Templates',
      count: counts.actions,
      icon: <PlayCircle size={24} />,
      desc: 'Configure card swipe outcomes, triggers & D20 skill checks',
    },
    {
      id: 'spells',
      label: 'Spells & Grimoire',
      count: counts.spells,
      icon: <Swords size={24} />,
      desc: 'Manage arcane spells, mana costs & elemental damage',
    },
    {
      id: 'skills',
      label: 'Combat Skills',
      count: counts.skills,
      icon: <Footprints size={24} />,
      desc: 'Manage martial techniques, stamina skills & buffs',
    },
    {
      id: 'mobs',
      label: 'Spawn Tables',
      count: counts.spawnLocations,
      icon: <Skull size={24} />,
      desc: 'Assign monster encounter pools per map region',
    },
  ];

  return (
    <div data-testid="editor-dashboard" className="h-full bg-[#0b0d0e] flex flex-col">
      {/* Header */}
      <div className="px-4 py-4 md:px-6 border-b border-white/10 flex flex-wrap justify-between items-center gap-3 bg-[#111316] sticky top-0 z-10">
        <div>
          <h1 className="text-lg md:text-xl font-serif font-semibold text-[#f3efe7] tracking-tight">
            Realm Editor Studio
          </h1>
          <p className="text-[11px] text-stone-400">
            Full RPG framework studio — edit Story Trees, Factions, Quests, Bestiary, Locations, and Mod Packs
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {packFeedback && (
            <div
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs ${
                packFeedback.ok
                  ? 'bg-emerald-950/80 border-emerald-500/40 text-emerald-300'
                  : 'bg-rose-950/80 border-rose-500/40 text-rose-300'
              }`}
            >
              {packFeedback.ok ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
              <span>{packFeedback.text}</span>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportPackFile}
            className="hidden"
          />

          <button
            type="button"
            data-testid="editor-import-pack-btn"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 text-stone-200 hover:text-white bg-[#16191e] hover:bg-[#1e2229] px-3 py-2 rounded-xl border border-white/10 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap"
          >
            <Upload size={14} className="text-[#d9b664]" />
            <span>Import Pack</span>
          </button>

          <button
            type="button"
            data-testid="editor-export-pack-btn"
            onClick={handleExportPack}
            className="flex items-center gap-1.5 text-stone-200 hover:text-white bg-[#16191e] hover:bg-[#1e2229] px-3 py-2 rounded-xl border border-white/10 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap"
          >
            <Download size={14} className="text-[#d9b664]" />
            <span>Export Pack</span>
          </button>

          <button
            type="button"
            onClick={onExit}
            className="flex items-center gap-2 text-stone-200 hover:text-white transition-colors bg-[#16191e] hover:bg-[#1e2229] px-3.5 py-2 rounded-xl border border-white/10 text-xs font-medium cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft size={15} /> <span>Return to Menu</span>
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto p-4 md:p-8 space-y-6">
        {/* Featured Unified Entity & Card Registry Manager Banner */}
        <button
          type="button"
          onClick={() => onSelectCategory('manager')}
          className="w-full bg-[#111316] border border-[#d9b664]/45 hover:border-[#d9b664] p-5 md:p-6 rounded-2xl text-left transition-colors group flex flex-col md:flex-row items-start md:items-center justify-between gap-4 cursor-pointer"
        >
          <div className="flex items-start md:items-center gap-4">
            <div className="p-3 bg-[#16191e] rounded-xl text-[#d9b664] border border-white/10 shrink-0">
              <Layers size={26} />
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1 text-[11px] font-mono tabular-nums">
                <span className="uppercase tracking-widest text-[#d9b664] font-semibold">
                  Master Registry
                </span>
                <span className="text-stone-600">·</span>
                <span className="text-stone-400">{counts.total} Framework Entities</span>
              </div>
              <h2 className="text-lg font-serif font-semibold text-[#f3efe7] group-hover:text-[#d9b664] transition-colors">
                Manage All Entities, Story Nodes, Factions &amp; Cards
              </h2>
              <p className="text-xs text-stone-400 mt-0.5 max-w-2xl">
                Inspect, search, edit, or remove every Story Tree focus, faction, quest, NPC, monster, option, location, item, spell, and skill in one place.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#d9b664] group-hover:bg-[#e5c77e] text-[#0b0d0e] font-semibold text-xs uppercase tracking-wider shrink-0 self-end md:self-center transition-colors whitespace-nowrap">
            <span>Open Manager</span>
            <ChevronRight size={15} />
          </div>
        </button>

        {/* Individual Category Editors Grid */}
        <div>
          <h3 className="text-[10px] font-semibold uppercase tracking-widest text-stone-500 mb-3">
            Framework Category Editors
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                data-testid={`editor-category-${cat.id}`}
                onClick={() => onSelectCategory(cat.id)}
                className="bg-[#111316] border border-white/8 p-4 rounded-xl text-left hover:border-[#d9b664]/50 hover:bg-[#16191e] transition-colors group flex flex-col justify-between gap-4 cursor-pointer"
              >
                <div className="flex items-center justify-between w-full">
                  <div className="p-2.5 bg-[#0b0d0e] rounded-lg text-stone-400 group-hover:text-[#d9b664] border border-white/8 transition-colors">
                    {cat.icon}
                  </div>
                  <span className="text-xs font-mono tabular-nums text-stone-400 group-hover:text-[#d9b664]">
                    {cat.count}
                  </span>
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[#f3efe7] mb-1">
                    {cat.label}
                  </h3>
                  <p className="text-xs text-stone-400 leading-relaxed">{cat.desc}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
