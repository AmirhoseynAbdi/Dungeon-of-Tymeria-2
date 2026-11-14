import React, { useMemo } from 'react';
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
  ScrollText
} from 'lucide-react';
import { modService } from '../../services/modService';
import { Agent } from '../../types';

interface EditorDashboardProps {
  onSelectCategory: (category: string) => void;
  onExit: () => void;
}

export const EditorDashboard: React.FC<EditorDashboardProps> = ({
  onSelectCategory,
  onExit
}) => {
  const counts = useMemo(() => {
    const mods = modService.loadMods();
    const agents = (Object.values(modService.getAllAgentsAndMobs(mods)) as Agent[]).filter(
      a => a.id !== 'player'
    ).length;
    const items = Object.keys(modService.getMergedItems(mods)).length;
    const world = Object.keys(modService.getMergedWorldNodes(mods)).length;
    const actions = Object.keys(modService.getMergedActions(mods)).length;
    const events = modService.getMergedEvents(mods).length;
    const quests = modService.getMergedQuests(mods).length;
    const spells = Object.keys(modService.getMergedSpells(mods)).length;
    const skills = Object.keys(modService.getMergedAbilities(mods)).length;
    const bestiary = Object.keys(modService.getMergedMobs(mods)).length;
    const spawnLocations = Object.keys(modService.getMergedSpawnTable(mods)).length;

    return {
      agents,
      items,
      world,
      actions,
      events,
      quests,
      spells,
      skills,
      bestiary,
      spawnLocations,
      total: agents + items + world + actions + events + quests + spells + skills + bestiary
    };
  }, []);

  const categories = [
    {
      id: 'bestiary',
      label: 'Bestiary',
      count: counts.bestiary,
      icon: <Skull size={28} />,
      desc: 'View, edit & create monster templates with custom stats, loot tables & combat behaviors'
    },
    {
      id: 'quests',
      label: 'Quests & Campaigns',
      count: counts.quests,
      icon: <ScrollText size={28} />,
      desc: 'Design Quest Starter Cards, prerequisites & ordered narrative Quest Step Cards'
    },
    {
      id: 'agents',
      label: 'Cards: NPCs & Mobs',
      count: counts.agents,
      icon: <User size={28} />,
      desc: 'Browse, create, edit & remove NPCs, Monsters & Landmarks'
    },
    {
      id: 'events',
      label: 'Card Events & Options',
      count: counts.events,
      icon: <Book size={28} />,
      desc: 'Manage encounter dialogs & directional card swipe options'
    },
    {
      id: 'world',
      label: 'Locations & Decks',
      count: counts.world,
      icon: <Map size={28} />,
      desc: 'Edit map locations, connections & location card decks'
    },
    {
      id: 'items',
      label: 'Items & Gear',
      count: counts.items,
      icon: <Package size={28} />,
      desc: 'Add, edit & remove weapons, armor, potions & loot'
    },
    {
      id: 'actions',
      label: 'Action Templates',
      count: counts.actions,
      icon: <PlayCircle size={28} />,
      desc: 'Configure card swipe outcomes, triggers & D20 skill checks'
    },
    {
      id: 'spells',
      label: 'Spells & Grimoire',
      count: counts.spells,
      icon: <Swords size={28} />,
      desc: 'Manage arcane spells, mana costs & elemental damage'
    },
    {
      id: 'skills',
      label: 'Combat Skills',
      count: counts.skills,
      icon: <Footprints size={28} />,
      desc: 'Manage martial techniques, stamina skills & buffs'
    },
    {
      id: 'mobs',
      label: 'Spawn Tables',
      count: counts.spawnLocations,
      icon: <Skull size={28} />,
      desc: 'Assign monster encounter pools per map region'
    }
  ];

  return (
    <div className="h-full bg-[#0b0d0e] flex flex-col">
      {/* Header */}
      <div className="px-4 py-4 md:px-6 border-b border-white/10 flex justify-between items-center bg-[#111316] sticky top-0 z-10">
        <div>
          <h1 className="text-lg md:text-xl font-serif font-semibold text-[#f3efe7] tracking-tight">
            Realm Editor
          </h1>
          <p className="text-[11px] text-stone-400">
            Manage quests, bestiary, items, cards, and locations
          </p>
        </div>
        <button
          type="button"
          onClick={onExit}
          className="flex items-center gap-2 text-stone-200 hover:text-white transition-colors bg-[#16191e] hover:bg-[#1e2229] px-3.5 py-2 rounded-xl border border-white/10 text-xs font-medium"
        >
          <ArrowLeft size={15} /> <span>Return to Menu</span>
        </button>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto p-4 md:p-8 space-y-6">
        {/* Featured Unified Entity & Card Registry Manager Banner */}
        <button
          type="button"
          onClick={() => onSelectCategory('manager')}
          className="w-full bg-[#111316] border border-[#d9b664]/45 hover:border-[#d9b664] p-5 md:p-6 rounded-2xl text-left transition-colors group flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
        >
          <div className="flex items-start md:items-center gap-4">
            <div className="p-3 bg-[#16191e] rounded-xl text-[#d9b664] border border-white/10 shrink-0">
              <Layers size={26} />
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[10px] font-semibold uppercase tracking-widest px-2 py-0.5 rounded bg-[#16191e] text-[#d9b664] border border-[#d9b664]/30">
                  Master Registry
                </span>
                <span className="text-xs font-mono tabular-nums text-stone-400">
                  {counts.total} Entities
                </span>
              </div>
              <h2 className="text-lg font-serif font-semibold text-[#f3efe7] group-hover:text-[#d9b664] transition-colors">
                Manage All Entities, Cards &amp; Swipe Options
              </h2>
              <p className="text-xs text-stone-400 mt-0.5 max-w-2xl">
                Inspect all existing cards, NPCs, monsters, options, locations, items, spells, and skills in one place.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#d9b664] group-hover:bg-[#e5c77e] text-[#0b0d0e] font-semibold text-xs uppercase tracking-wider shrink-0 self-end md:self-center transition-colors">
            <span>Open Manager</span>
            <ChevronRight size={15} />
          </div>
        </button>

        {/* Individual Category Editors Grid */}
        <div>
          <h3 className="text-[10px] font-semibold uppercase tracking-widest text-stone-500 mb-3">
            Category Editors
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {categories.map(cat => (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.id)}
                className="bg-[#111316] border border-white/8 p-4 rounded-xl text-left hover:border-[#d9b664]/50 hover:bg-[#16191e] transition-colors group flex flex-col justify-between gap-4"
              >
                <div className="flex items-center justify-between w-full">
                  <div className="p-2.5 bg-[#0b0d0e] rounded-lg text-stone-400 group-hover:text-[#d9b664] border border-white/8 transition-colors">
                    {cat.icon}
                  </div>
                  <span className="text-[11px] font-mono tabular-nums px-2 py-0.5 rounded bg-[#0b0d0e] text-stone-400 border border-white/8 group-hover:text-[#d9b664]">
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
