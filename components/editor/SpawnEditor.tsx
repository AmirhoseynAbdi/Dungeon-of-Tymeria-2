import React, { useState, useEffect } from 'react';
import { Agent, WorldNode } from '../../types';
import { assetService } from '../../services/assetService';
import { modService } from '../../services/modService';
import { useGame } from '../../context/GameContext';
import { Save, ArrowLeft, Skull, Plus, X, MapPin, CheckCircle2 } from 'lucide-react';

interface SpawnEditorProps {
  onBack: () => void;
}

export const SpawnEditor: React.FC<SpawnEditorProps> = ({ onBack }) => {
  const { actions } = useGame();
  const [spawnTable, setSpawnTable] = useState<Record<string, string[]>>({});
  const [nodes, setNodes] = useState<Record<string, WorldNode>>({});
  const [availableMobs, setAvailableMobs] = useState<Agent[]>([]);

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [showMobModal, setShowMobModal] = useState(false);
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
    const loadedNodes = modService.getMergedWorldNodes(mods);
    const loadedTable = modService.getMergedSpawnTable(mods);
    const allDefinitions = modService.getAllAgentsAndMobs(mods);

    setNodes(loadedNodes);
    setSpawnTable(loadedTable);

    const mobList = Object.values(allDefinitions).filter(a => a.type === 'MONSTER');
    setAvailableMobs(mobList);

    const firstNodeId = Object.keys(loadedNodes)[0] || null;
    setSelectedNodeId(firstNodeId);
  }, []);

  const handleSave = () => {
    const mods = modService.loadMods();
    mods.spawnTable = spawnTable;
    modService.saveMods(mods);
    actions.reloadMods();
    showToast('Saved location monster spawn pools!');
  };

  const addMobToLocation = (mobId: string) => {
    if (!selectedNodeId) return;
    setSpawnTable(prev => {
      const currentList = prev[selectedNodeId] || [];
      return {
        ...prev,
        [selectedNodeId]: [...currentList, mobId]
      };
    });
    setShowMobModal(false);
  };

  const removeMobFromLocation = (index: number) => {
    if (!selectedNodeId) return;
    setSpawnTable(prev => {
      const currentList = [...(prev[selectedNodeId] || [])];
      currentList.splice(index, 1);
      return {
        ...prev,
        [selectedNodeId]: currentList
      };
    });
  };

  const selectedNode = selectedNodeId ? nodes[selectedNodeId] : null;
  const currentSpawns = selectedNodeId ? spawnTable[selectedNodeId] || [] : [];

  return (
    <div className="flex flex-col h-full bg-stone-950 text-stone-200 overflow-hidden relative">
      {/* Header */}
      <div className="p-3 md:p-4 border-b border-stone-800 bg-stone-900 flex justify-between items-center shadow-lg z-10 shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 text-stone-400 hover:text-white bg-stone-800 px-3 py-1.5 rounded-lg border border-stone-700 text-xs font-bold uppercase transition-colors"
          >
            <ArrowLeft size={16} /> Back
          </button>
          <h2 className="text-base md:text-lg font-serif font-bold text-red-500 tracking-widest uppercase flex items-center gap-2">
            <Skull size={18} /> Spawn Pool Manager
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
            onClick={handleSave}
            className="bg-emerald-700 hover:bg-emerald-600 text-white px-4 py-1.5 rounded-lg flex items-center gap-1.5 font-bold text-xs uppercase tracking-wider shadow-lg transition-all"
          >
            <Save size={15} /> Save Spawns
          </button>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {/* LEFT: LOCATIONS LIST */}
        <div className="flex flex-col overflow-y-auto shrink-0 bg-stone-900 border-r border-stone-800 w-64">
          <div className="p-3 border-b border-stone-800 bg-stone-900 sticky top-0 z-10">
            <span className="text-xs font-bold text-stone-500 uppercase tracking-wider">
              Locations
            </span>
          </div>
          <div className="p-2 space-y-1">
            {Object.values(nodes).map((node: WorldNode) => {
              const hasSpawns = spawnTable[node.id] && spawnTable[node.id].length > 0;
              const isSelected = selectedNodeId === node.id;
              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => setSelectedNodeId(node.id)}
                  className={`w-full text-left p-3 rounded-lg flex justify-between items-center transition-all ${
                    isSelected
                      ? 'bg-stone-800 border border-stone-700 text-white shadow-md'
                      : 'text-stone-400 hover:bg-stone-800/50 hover:text-stone-300'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <MapPin size={14} className={isSelected ? 'text-rpg-gold' : 'text-stone-600'} />
                    <span className="text-xs font-bold truncate max-w-[140px]">{node.name}</span>
                  </div>
                  {hasSpawns && <div className="w-1.5 h-1.5 rounded-full bg-red-500" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* RIGHT: CONFIGURATION */}
        <div className="flex-1 bg-stone-950 flex flex-col overflow-hidden relative">
          {selectedNode ? (
            <>
              <div className="p-4 md:p-6 pb-2">
                <div className="flex justify-between items-start mb-2">
                  <div>
                    <h1 className="text-xl md:text-2xl font-serif font-bold text-white">
                      {selectedNode.name}
                    </h1>
                    <p className="text-xs text-stone-500 uppercase tracking-wide">
                      {selectedNode.type} • Stability {selectedNode.stability}%
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-xs text-stone-600 font-mono hidden md:inline">
                      {selectedNodeId}
                    </span>
                  </div>
                </div>
                <div className="h-px w-full bg-stone-800 mb-4" />

                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-xs md:text-sm font-bold text-stone-400 uppercase tracking-wider flex items-center gap-2">
                    Assigned Monster Spawns{' '}
                    <span className="bg-stone-800 text-stone-300 px-2 py-0.5 rounded-full text-[10px]">
                      {currentSpawns.length}
                    </span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowMobModal(true)}
                    className="flex items-center gap-2 px-4 py-2 bg-red-900/30 border border-red-900/50 text-red-400 hover:bg-red-900/50 hover:text-white rounded-lg text-xs font-bold uppercase transition-all"
                  >
                    <Plus size={14} /> Add Monster
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 md:p-6 pt-0">
                {currentSpawns.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-40 border-2 border-dashed border-stone-800 rounded-xl bg-stone-900/20">
                    <Skull size={32} className="text-stone-700 mb-2" />
                    <span className="text-stone-600 text-xs font-bold uppercase">
                      No Monsters Assigned
                    </span>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {currentSpawns.map((mobId, idx) => {
                      const mob = availableMobs.find(m => m.id === mobId);
                      if (!mob) {
                        return (
                          <div
                            key={idx}
                            className="bg-red-900/10 border border-red-900/30 p-3 rounded flex items-center justify-between text-red-500 text-xs"
                          >
                            <span>Unknown ID: {mobId}</span>
                            <button type="button" onClick={() => removeMobFromLocation(idx)}>
                              <X size={14} />
                            </button>
                          </div>
                        );
                      }

                      return (
                        <div
                          key={idx}
                          className="bg-stone-900 border border-stone-700 p-3 rounded-lg flex items-center gap-3 relative group hover:border-stone-500 transition-colors"
                        >
                          <div
                            className={`w-10 h-10 rounded border-2 overflow-hidden shrink-0 ${
                              mob.role === 'BOSS' ? 'border-yellow-500' : 'border-stone-600'
                            }`}
                          >
                            <img
                              src={assetService.getAvatarUrl(mob.icon)}
                              alt={mob.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div
                              className={`font-bold text-sm truncate ${
                                mob.role === 'BOSS' ? 'text-yellow-500' : 'text-stone-300'
                              }`}
                            >
                              {mob.name}
                            </div>
                            <div className="text-[10px] text-stone-500 uppercase">
                              Lvl {mob.level} {mob.role !== 'NONE' ? mob.role : ''}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeMobFromLocation(idx)}
                            className="p-1 text-stone-500 hover:text-red-400 transition-opacity"
                            title="Remove monster from location spawn pool"
                          >
                            <X size={14} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="flex items-center justify-center h-full text-stone-600 font-bold uppercase text-xs tracking-widest">
              Select a location
            </div>
          )}
        </div>
      </div>

      {/* MODAL: ADD MONSTER */}
      {showMobModal && (
        <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-8">
          <div className="w-full max-w-4xl h-[80vh] bg-stone-900 rounded-xl border border-stone-700 shadow-2xl flex flex-col">
            <div className="p-4 border-b border-stone-800 flex justify-between items-center bg-stone-950 rounded-t-xl">
              <h2 className="text-lg font-serif font-bold text-white tracking-wider">Bestiary</h2>
              <div className="flex items-center gap-4">
                <input
                  type="text"
                  placeholder="Search..."
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  className="bg-stone-900 border border-stone-800 rounded px-3 py-1.5 text-xs text-white focus:border-stone-600 outline-none w-48"
                />
                <button
                  type="button"
                  onClick={() => setShowMobModal(false)}
                  className="text-stone-500 hover:text-white"
                >
                  <X size={24} />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 bg-stone-900">
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {availableMobs
                  .filter(m => m.name.toLowerCase().includes(searchTerm.toLowerCase()))
                  .map(mob => (
                    <button
                      key={mob.id}
                      type="button"
                      onClick={() => addMobToLocation(mob.id)}
                      className={`flex flex-col items-center p-4 rounded-xl border-2 bg-stone-950 transition-all hover:-translate-y-1 hover:shadow-xl ${
                        mob.role === 'BOSS'
                          ? 'border-yellow-900/50 hover:border-yellow-500'
                          : 'border-stone-800 hover:border-stone-500'
                      }`}
                    >
                      <div className="w-16 h-16 rounded-full overflow-hidden mb-3 border-2 border-stone-700 shadow-lg">
                        <img
                          src={assetService.getAvatarUrl(mob.icon)}
                          alt={mob.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <h3
                        className={`font-bold text-sm text-center mb-1 ${
                          mob.role === 'BOSS' ? 'text-yellow-500' : 'text-stone-200'
                        }`}
                      >
                        {mob.name}
                      </h3>
                      <span className="text-[10px] uppercase font-bold text-stone-500 bg-stone-900 px-2 py-0.5 rounded border border-stone-800">
                        Lvl {mob.level} {mob.role !== 'NONE' ? mob.role : ''}
                      </span>
                    </button>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
