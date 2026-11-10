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
      spawnLocations,
      total: agents + items + world + actions + events + quests + spells + skills
    };
  }, []);

  const categories = [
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
    <div className="h-full bg-stone-950 flex flex-col">
      {/* Header */}
      <div className="p-4 md:p-6 border-b border-stone-800 flex justify-between items-center bg-stone-900 sticky top-0 z-10">
        <div>
          <h1 className="text-xl md:text-2xl font-serif font-bold text-rpg-gold tracking-widest">
            REALM EDITOR & ENTITY MANAGER
          </h1>
          <p className="text-[10px] md:text-xs text-stone-400 uppercase tracking-wide">
            View, Add, Edit & Remove Any Card, Option, NPC, Item or Location
          </p>
        </div>
        <button
          type="button"
          onClick={onExit}
          className="flex items-center gap-2 text-stone-300 hover:text-white transition-colors bg-stone-800 hover:bg-stone-700 px-3 py-2 md:px-4 md:py-2 rounded-lg border border-stone-700 active:scale-95 text-xs font-bold uppercase tracking-wider"
        >
          <ArrowLeft size={16} /> <span>Return to Menu</span>
        </button>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto p-4 md:p-8 space-y-6">
        {/* Featured Unified Entity & Card Registry Manager Banner */}
        <button
          type="button"
          onClick={() => onSelectCategory('manager')}
          className="w-full bg-gradient-to-r from-stone-900 via-stone-900 to-amber-950/30 border-2 border-rpg-gold/60 hover:border-rpg-gold p-5 md:p-6 rounded-2xl text-left transition-all group shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
        >
          <div className="flex items-start md:items-center gap-4">
            <div className="p-3.5 bg-stone-950 rounded-xl text-rpg-gold border border-rpg-gold/40 shadow-inner shrink-0">
              <Layers size={32} />
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded bg-rpg-gold/20 text-rpg-gold border border-rpg-gold/40">
                  Master Registry
                </span>
                <span className="text-xs font-mono text-stone-400">
                  {counts.total} Active Entities
                </span>
              </div>
              <h2 className="text-lg md:text-xl font-serif font-bold text-white group-hover:text-rpg-gold transition-colors">
                Manage All Entities, Cards & Swipe Options
              </h2>
              <p className="text-xs md:text-sm text-stone-400 mt-0.5">
                Inspect all existing cards, NPCs, monsters, card options, location decks, items, spells, and skills — add new entities or remove existing ones in one place.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rpg-gold text-stone-950 font-bold text-xs uppercase tracking-wider shrink-0 self-end md:self-center group-hover:bg-amber-400 transition-colors">
            <span>Open Entity Manager</span>
            <ChevronRight size={16} />
          </div>
        </button>

        {/* Individual Category Editors Grid */}
        <div>
          <h3 className="text-xs font-bold uppercase tracking-widest text-stone-500 mb-3">
            Dedicated Entity Editors (Create, Inspect, Modify & Delete)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {categories.map(cat => (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.id)}
                className="bg-stone-900 border border-stone-800 p-5 rounded-xl text-left hover:border-rpg-gold hover:bg-stone-800/80 transition-all group shadow-lg flex flex-col justify-between gap-4 active:scale-[0.99]"
              >
                <div className="flex items-center justify-between w-full">
                  <div className="p-2.5 bg-stone-950 rounded-lg text-stone-400 group-hover:text-rpg-gold border border-stone-800 group-hover:border-stone-600 transition-colors">
                    {cat.icon}
                  </div>
                  <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-md bg-stone-950 text-stone-300 border border-stone-800 group-hover:border-rpg-gold/40 group-hover:text-rpg-gold">
                    {cat.count} existing
                  </span>
                </div>
                <div>
                  <h3 className="text-base font-bold text-stone-200 group-hover:text-white mb-1">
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
