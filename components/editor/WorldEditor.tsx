import React, { useState, useRef, useEffect } from 'react';
import { WorldNode, Agent } from '../../types';
import { assetService } from '../../services/assetService';
import { modService } from '../../services/modService';
import { useGame } from '../../context/GameContext';
import { TagSelector } from './shared/TagSelector';
import {
  Save,
  ArrowLeft,
  Plus,
  Map as MapIcon,
  Link as LinkIcon,
  Upload,
  Trash2,
  Crosshair,
  ChevronDown,
  CheckCircle2,
  MapPin
} from 'lucide-react';

interface WorldEditorProps {
  onBack: () => void;
  initialSelectedId?: string | null;
}

const NODE_TYPES = ['CITY', 'VILLAGE', 'LANDMARK', 'DUNGEON'];
const FACTIONS = ['kingdom', 'empire', 'bandits', 'neutral', 'elves', 'dwarves'];
const RESOURCES = [
  'iron_ingot',
  'gold',
  'grain',
  'elven_silk',
  'mana_crystal',
  'red_herb',
  'blue_herb'
];

export const WorldEditor: React.FC<WorldEditorProps> = ({ onBack, initialSelectedId }) => {
  const { actions } = useGame();
  const [nodes, setNodes] = useState<Record<string, WorldNode>>({});
  const [agentsMap, setAgentsMap] = useState<Record<string, Agent>>({});
  const [deletedNodeIds, setDeletedNodeIds] = useState<string[]>([]);
  const [mapImage, setMapImage] = useState<string>(assetService.getWorldMapUrl());
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [mode, setMode] = useState<'SELECT' | 'CONNECT'>('SELECT');
  const [dragNodeId, setDragNodeId] = useState<string | null>(null);
  const [isInspectorOpen, setIsInspectorOpen] = useState(true);
  const [cardToAdd, setCardToAdd] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const mapRef = useRef<HTMLDivElement>(null);

  const showToast = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => {
      setStatusMsg(prev => (prev === msg ? null : prev));
    }, 3000);
  };

  useEffect(() => {
    const mods = modService.loadMods();
    const loadedNodes = modService.getMergedWorldNodes(mods);
    const loadedAgents = modService.getAllAgentsAndMobs(mods);
    setNodes(loadedNodes);
    setAgentsMap(loadedAgents);
    if (mods.customMapImage) setMapImage(mods.customMapImage);

    if (initialSelectedId === '__NEW__') {
      const id = `node_${Date.now()}`;
      const newNode: WorldNode = {
        id,
        name: 'New Location',
        type: 'LANDMARK',
        description: 'An unexplored frontier region.',
        x: 50,
        y: 50,
        neighbors: ['crossroads'],
        backgroundImage: 'default_bg.jpg',
        presentAgentIds: [],
        stability: 50,
        blightLevel: 0,
        controllingFaction: 'neutral',
        resources: []
      };
      const withNew = { ...loadedNodes, [id]: newNode };
      if (withNew.crossroads) {
        withNew.crossroads = {
          ...withNew.crossroads,
          neighbors: [...withNew.crossroads.neighbors, id]
        };
      }
      setNodes(withNew);
      setSelectedNodeId(id);
      setIsInspectorOpen(true);
    } else if (initialSelectedId && loadedNodes[initialSelectedId]) {
      setSelectedNodeId(initialSelectedId);
      setIsInspectorOpen(true);
    } else {
      const firstId = Object.keys(loadedNodes)[0] || null;
      setSelectedNodeId(firstId);
      setIsInspectorOpen(true);
    }
  }, [initialSelectedId]);

  const handleMapClick = (e: React.MouseEvent) => {
    if (dragNodeId) return;
    if (e.target === mapRef.current) {
      setSelectedNodeId(null);
      setIsInspectorOpen(false);
    }
  };

  const handleNodeClick = (nodeId: string, e: React.MouseEvent) => {
    e.stopPropagation();

    if (mode === 'CONNECT') {
      if (selectedNodeId) {
        if (selectedNodeId !== nodeId) {
          toggleConnection(selectedNodeId, nodeId);
          setSelectedNodeId(nodeId);
        } else {
          setSelectedNodeId(null);
        }
      } else {
        setSelectedNodeId(nodeId);
      }
    } else {
      setSelectedNodeId(nodeId);
      setIsInspectorOpen(true);
    }
  };

  const handlePointerDown = (nodeId: string, e: React.PointerEvent) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    if (mode === 'CONNECT') return;

    const target = e.currentTarget as HTMLDivElement;
    target.setPointerCapture(e.pointerId);

    setDragNodeId(nodeId);
    setSelectedNodeId(nodeId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragNodeId || !mapRef.current) return;
    e.preventDefault();

    const rect = mapRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));

    setNodes(prev => ({
      ...prev,
      [dragNodeId]: { ...prev[dragNodeId], x: Math.round(x), y: Math.round(y) }
    }));
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (dragNodeId) {
      e.stopPropagation();
      const target = e.currentTarget as HTMLDivElement;
      if (target.hasPointerCapture && target.hasPointerCapture(e.pointerId)) {
        target.releasePointerCapture(e.pointerId);
      }
      setDragNodeId(null);
    }
  };

  const toggleConnection = (idA: string, idB: string) => {
    setNodes(prev => {
      const next = { ...prev };
      const nodeA = { ...next[idA] };
      const nodeB = { ...next[idB] };

      if (nodeA.neighbors.includes(idB)) {
        nodeA.neighbors = nodeA.neighbors.filter(n => n !== idB);
        nodeB.neighbors = nodeB.neighbors.filter(n => n !== idA);
      } else {
        nodeA.neighbors = [...nodeA.neighbors, idB];
        nodeB.neighbors = [...nodeB.neighbors, idA];
      }

      next[idA] = nodeA;
      next[idB] = nodeB;
      return next;
    });
  };

  const addNode = () => {
    const id = `node_${Date.now()}`;
    const newNode: WorldNode = {
      id,
      name: 'New Location',
      type: 'LANDMARK',
      description: 'An unexplored area.',
      x: 50,
      y: 50,
      neighbors: nodes.crossroads ? ['crossroads'] : [],
      backgroundImage: 'default_bg.jpg',
      presentAgentIds: [],
      stability: 50,
      blightLevel: 0,
      controllingFaction: 'neutral',
      resources: []
    };
    setNodes(prev => {
      const next = { ...prev, [id]: newNode };
      if (next.crossroads && !next.crossroads.neighbors.includes(id)) {
        next.crossroads = {
          ...next.crossroads,
          neighbors: [...next.crossroads.neighbors, id]
        };
      }
      return next;
    });
    setSelectedNodeId(id);
    setMode('SELECT');
    setIsInspectorOpen(true);
    showToast('Added new location — edit properties and click Save.');
  };

  const deleteNode = (id: string) => {
    if (id === 'crossroads') {
      showToast('Cannot delete the starting Crossroads location.');
      return;
    }
    const targetName = nodes[id]?.name || id;
    setNodes(prev => {
      const next = { ...prev };
      Object.values(next).forEach((node: WorldNode) => {
        node.neighbors = node.neighbors.filter(n => n !== id);
      });
      delete next[id];
      return next;
    });
    setDeletedNodeIds(prev => [...prev, id]);
    modService.deleteWorldNode(id);
    actions.reloadMods();
    const remainingIds = Object.keys(nodes).filter(k => k !== id);
    setSelectedNodeId(remainingIds[0] || null);
    showToast(`Deleted location "${targetName}"`);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setMapImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSave = () => {
    modService.saveAllWorldNodes(nodes, deletedNodeIds, mapImage);
    actions.reloadMods();
    showToast('Saved World Map & Location Card Decks!');
  };

  const updateSelectedNode = (updates: Partial<WorldNode>) => {
    if (!selectedNodeId) return;
    setNodes(prev => ({
      ...prev,
      [selectedNodeId]: { ...prev[selectedNodeId], ...updates }
    }));
  };

  const selectedNode = selectedNodeId ? nodes[selectedNodeId] : null;

  const handleAddCardToDeck = () => {
    if (!selectedNode || !cardToAdd) return;
    if (selectedNode.presentAgentIds.includes(cardToAdd)) {
      showToast('Card is already in this location deck.');
      return;
    }
    updateSelectedNode({
      presentAgentIds: [...selectedNode.presentAgentIds, cardToAdd]
    });
    const targetAgent = agentsMap[cardToAdd];
    if (targetAgent) {
      modService.upsertAgent({ ...targetAgent, locationId: selectedNode.id });
    }
    setCardToAdd('');
    showToast(`Added "${targetAgent?.name || cardToAdd}" to ${selectedNode.name}`);
  };

  const handleRemoveCardFromDeck = (agentId: string) => {
    if (!selectedNode) return;
    updateSelectedNode({
      presentAgentIds: selectedNode.presentAgentIds.filter(id => id !== agentId)
    });
    const targetAgent = agentsMap[agentId];
    if (targetAgent && targetAgent.locationId === selectedNode.id) {
      modService.upsertAgent({ ...targetAgent, locationId: '' });
    }
    showToast(`Removed card from ${selectedNode.name}`);
  };

  return (
    <div className="flex flex-col h-full bg-stone-950 text-stone-200 overflow-hidden relative">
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
            <MapIcon size={18} /> Locations & Card Decks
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
            onClick={addNode}
            className="bg-stone-800 hover:bg-stone-700 text-amber-400 border border-amber-700/50 px-3 py-1.5 rounded-lg flex items-center gap-1.5 font-bold text-xs uppercase tracking-wider"
          >
            <Plus size={15} /> Add Location
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="bg-emerald-700 hover:bg-emerald-600 text-white px-4 py-1.5 rounded-lg flex items-center gap-1.5 font-bold text-xs uppercase tracking-wider shadow-lg transition-all"
          >
            <Save size={15} /> Save Map
          </button>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden relative">
        {/* LEFT SIDEBAR: EXISTING LOCATIONS LIST */}
        <div className="hidden md:flex flex-col w-60 bg-stone-900 border-r border-stone-800 shrink-0 overflow-y-auto">
          <div className="p-3 border-b border-stone-800 flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
              Locations ({Object.keys(nodes).length})
            </span>
            <button
              type="button"
              onClick={addNode}
              className="text-xs font-bold text-rpg-gold hover:underline flex items-center gap-1"
            >
              <Plus size={12} /> New
            </button>
          </div>
          <div className="p-2 space-y-1">
            {Object.values(nodes).map((node: WorldNode) => {
              const isSelected = selectedNodeId === node.id;
              return (
                <div
                  key={node.id}
                  onClick={() => {
                    setSelectedNodeId(node.id);
                    setIsInspectorOpen(true);
                  }}
                  className={`group flex items-center justify-between p-2.5 rounded-lg cursor-pointer transition-all border ${
                    isSelected
                      ? 'bg-stone-800 border-rpg-gold/60 text-white'
                      : 'border-transparent text-stone-400 hover:bg-stone-800/50 hover:text-stone-200'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <MapPin
                      size={14}
                      className={isSelected ? 'text-rpg-gold shrink-0' : 'text-stone-600 shrink-0'}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{node.name}</div>
                      <div className="text-[10px] text-stone-500">
                        {node.type} • {(node.presentAgentIds || []).length} cards
                      </div>
                    </div>
                  </div>
                  {node.id !== 'crossroads' && (
                    <button
                      type="button"
                      onClick={e => {
                        e.stopPropagation();
                        deleteNode(node.id);
                      }}
                      className="opacity-70 group-hover:opacity-100 p-1 text-stone-500 hover:text-red-400"
                      title="Delete location"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* CENTER: MAP CANVAS */}
        <div className="flex-1 relative bg-stone-900 overflow-hidden flex items-center justify-center">
          {/* Toolbar */}
          <div className="absolute top-4 left-4 z-20 flex flex-col gap-2">
            <label
              className="bg-stone-800 p-2.5 rounded-full border border-stone-700 text-stone-400 hover:text-white hover:border-rpg-gold cursor-pointer shadow-xl transition-all"
              title="Upload Custom Map Image"
            >
              <Upload size={18} />
              <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
            </label>
            <button
              type="button"
              onClick={addNode}
              className="bg-stone-800 p-2.5 rounded-full border border-stone-700 text-stone-400 hover:text-emerald-400 hover:border-emerald-500 shadow-xl transition-all"
              title="Add Location Node"
            >
              <Plus size={18} />
            </button>
            <button
              type="button"
              onClick={() => setMode(mode === 'CONNECT' ? 'SELECT' : 'CONNECT')}
              className={`p-2.5 rounded-full border shadow-xl transition-all ${
                mode === 'CONNECT'
                  ? 'bg-blue-900 border-blue-500 text-blue-200'
                  : 'bg-stone-800 border-stone-700 text-stone-400 hover:text-white'
              }`}
              title="Link / Unlink Roads"
            >
              <LinkIcon size={18} />
            </button>
          </div>

          <div
            ref={mapRef}
            className={`relative aspect-square w-full max-w-full md:max-w-[75vh] bg-black shadow-2xl ${
              mode === 'CONNECT' ? 'cursor-crosshair' : 'cursor-default'
            }`}
            onClick={handleMapClick}
            style={{ touchAction: 'none' }}
            onPointerMove={handlePointerMove}
          >
            <img
              src={mapImage}
              alt="World Map"
              className="absolute inset-0 w-full h-full object-cover pointer-events-none opacity-50"
            />
            <div
              className="absolute inset-0 pointer-events-none opacity-10"
              style={{
                backgroundImage:
                  'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)',
                backgroundSize: '25px 25px'
              }}
            />

            <svg className="absolute inset-0 w-full h-full pointer-events-none">
              {Object.values(nodes).map((node: WorldNode) =>
                node.neighbors.map(nId => {
                  const neighbor = nodes[nId];
                  if (!neighbor) return null;
                  return (
                    <line
                      key={`${node.id}-${nId}`}
                      x1={`${node.x}%`}
                      y1={`${node.y}%`}
                      x2={`${neighbor.x}%`}
                      y2={`${neighbor.y}%`}
                      stroke={
                        mode === 'CONNECT' && (selectedNodeId === node.id || selectedNodeId === nId)
                          ? '#3b82f6'
                          : '#78716c'
                      }
                      strokeWidth="2"
                      strokeDasharray="4"
                    />
                  );
                })
              )}
            </svg>

            {Object.values(nodes).map((node: WorldNode) => {
              const isSelected = selectedNodeId === node.id;
              return (
                <div
                  key={node.id}
                  onPointerDown={e => handlePointerDown(node.id, e)}
                  onPointerUp={handlePointerUp}
                  onClick={e => handleNodeClick(node.id, e)}
                  className={`absolute w-8 h-8 -ml-4 -mt-4 rounded-full border-2 transition-transform shadow-lg flex items-center justify-center group touch-none ${
                    mode === 'CONNECT' ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'
                  } ${
                    isSelected
                      ? 'scale-125 border-white bg-rpg-gold z-20'
                      : 'bg-stone-800 border-stone-500 hover:border-rpg-gold'
                  }`}
                  style={{ left: `${node.x}%`, top: `${node.y}%` }}
                  title={node.name}
                >
                  {isSelected && (
                    <div className="absolute inset-0 -m-3 rounded-full border border-white animate-ping opacity-50 pointer-events-none" />
                  )}
                  <span className="absolute top-9 whitespace-nowrap px-1.5 py-0.5 rounded bg-black/80 text-[10px] font-bold text-stone-200 pointer-events-none">
                    {node.name}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* RIGHT: LOCATION & DECK INSPECTOR */}
        <div
          className={`fixed md:static inset-x-0 bottom-0 z-30 flex flex-col bg-stone-900 border-t md:border-l border-stone-800 transition-all duration-300 ease-out ${
            isInspectorOpen && selectedNode
              ? 'h-[55%] md:h-full md:w-80 lg:w-96 translate-y-0'
              : 'h-0 md:h-full md:w-80 lg:w-96 translate-y-full md:translate-y-0'
          }`}
        >
          {selectedNode ? (
            <div className="flex-1 overflow-y-auto p-4 space-y-5">
              <div className="flex justify-between items-center border-b border-stone-800 pb-2">
                <h3 className="text-rpg-gold font-serif font-bold text-base uppercase tracking-wide">
                  Location Inspector
                </h3>
                <button
                  type="button"
                  onClick={() => setIsInspectorOpen(false)}
                  className="md:hidden p-1 bg-stone-800 rounded-full"
                >
                  <ChevronDown size={18} />
                </button>
              </div>

              {/* Identity */}
              <div className="space-y-3">
                <div>
                  <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">
                    Location ID
                  </label>
                  <input
                    disabled
                    value={selectedNode.id}
                    className="w-full bg-stone-950 border border-stone-800 rounded p-2 text-xs font-mono text-stone-500"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">
                    Name
                  </label>
                  <input
                    value={selectedNode.name}
                    onChange={e => updateSelectedNode({ name: e.target.value })}
                    className="w-full bg-stone-950 border border-stone-700 rounded p-2 text-sm font-bold text-white focus:border-rpg-gold outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">
                      Type
                    </label>
                    <select
                      value={selectedNode.type}
                      onChange={e => updateSelectedNode({ type: e.target.value as any })}
                      className="w-full bg-stone-950 border border-stone-700 rounded p-2 text-xs text-stone-300 outline-none"
                    >
                      {NODE_TYPES.map(t => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">
                      Faction
                    </label>
                    <select
                      value={selectedNode.controllingFaction}
                      onChange={e => updateSelectedNode({ controllingFaction: e.target.value })}
                      className="w-full bg-stone-950 border border-stone-700 rounded p-2 text-xs text-stone-300 outline-none"
                    >
                      {FACTIONS.map(f => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Biome Stage Selector */}
              <div>
                <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">
                  Pop-Up Book Biome Stage
                </label>
                <select
                  value={selectedNode.backgroundImage || 'bg_forest.jpg'}
                  onChange={e => updateSelectedNode({ backgroundImage: e.target.value })}
                  className="w-full bg-stone-950 border border-stone-700 rounded p-2 text-xs text-stone-200 outline-none focus:border-rpg-gold"
                >
                  <option value="bg_forest.jpg">Forest (Vines, Gnarled Trees & Ferns)</option>
                  <option value="bg_town.jpg">Town (Tavern Sign, Market Stalls & Barrels)</option>
                  <option value="bg_city.jpg">City (Royal Banners, Stone Towers & Streetlamps)</option>
                  <option value="bg_desert.jpg">Desert (Saguaro Cacti, Red Rocks & Dusk Sun)</option>
                  <option value="bg_mountain.jpg">Mountain (Craggy Boulders & Swaying Pines)</option>
                  <option value="bg_dungeon.jpg">Dungeon (Stalactites, Chains, Torches & Minecart)</option>
                  <option value="bg_swamp.jpg">Swamp (Weeping Moss, Cypress & Cattails)</option>
                  <option value="bg_tundra.jpg">Tundra (Hanging Icicles, Ice Spikes & Snow Pines)</option>
                </select>
              </div>

              {/* Description */}
              <div>
                <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">
                  Description
                </label>
                <textarea
                  value={selectedNode.description}
                  onChange={e => updateSelectedNode({ description: e.target.value })}
                  className="w-full bg-stone-950 border border-stone-700 rounded p-2 text-xs text-stone-300 h-16 resize-none focus:border-rpg-gold outline-none"
                />
              </div>

              {/* LOCATION CARD DECK MANAGER */}
              <div className="bg-stone-950/80 p-3.5 rounded-xl border border-stone-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-rpg-gold">
                    Cards in Location Deck (
                    {(selectedNode.presentAgentIds || []).filter(id => id !== 'player').length})
                  </span>
                </div>

                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {(selectedNode.presentAgentIds || [])
                    .filter(id => id !== 'player')
                    .map(agentId => {
                      const card = agentsMap[agentId];
                    return (
                      <div
                        key={agentId}
                        className="flex items-center justify-between bg-stone-900 border border-stone-800 rounded-lg px-2.5 py-1.5 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {card && (
                            <img
                              src={assetService.getAvatarUrl(card.icon)}
                              alt={card.name}
                              className="w-6 h-6 rounded object-cover shrink-0"
                            />
                          )}
                          <div className="min-w-0">
                            <div className="font-bold text-stone-200 truncate">
                              {card ? card.name : agentId}
                            </div>
                            {card && (
                              <div className="text-[9px] uppercase text-stone-500">
                                {card.type} • {card.role}
                              </div>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveCardFromDeck(agentId)}
                          className="text-stone-500 hover:text-red-400 p-1"
                          title="Remove card from this location"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    );
                  })}
                  {(selectedNode.presentAgentIds || []).length === 0 && (
                    <div className="text-[11px] text-stone-500 italic">
                      No fixed cards assigned to this location.
                    </div>
                  )}
                </div>

                <div className="flex gap-1.5 pt-1">
                  <select
                    value={cardToAdd}
                    onChange={e => setCardToAdd(e.target.value)}
                    className="flex-1 bg-stone-900 border border-stone-700 rounded-lg px-2 py-1.5 text-xs text-stone-300"
                  >
                    <option value="">Add card to deck...</option>
                    {(Object.values(agentsMap) as Agent[])
                      .filter(
                        a =>
                          a.id !== 'player' &&
                          !(selectedNode.presentAgentIds || []).includes(a.id)
                      )
                      .map(a => (
                        <option key={a.id} value={a.id}>
                          {a.name} ({a.type})
                        </option>
                      ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleAddCardToDeck}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-800 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1"
                  >
                    <Plus size={13} /> Add
                  </button>
                </div>
              </div>

              {/* Stability & Blight Sliders */}
              <div className="bg-stone-950/60 p-3.5 rounded-xl border border-stone-800 space-y-3">
                <div>
                  <div className="flex justify-between text-[10px] font-bold uppercase text-stone-500 mb-1">
                    <span>Stability</span>
                    <span className="text-blue-400">{selectedNode.stability}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={selectedNode.stability}
                    onChange={e => updateSelectedNode({ stability: parseInt(e.target.value) })}
                    className="w-full h-2 bg-stone-700 rounded-lg appearance-none cursor-pointer accent-blue-500"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[10px] font-bold uppercase text-stone-500 mb-1">
                    <span>Blight Level</span>
                    <span className="text-purple-400">{selectedNode.blightLevel}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={selectedNode.blightLevel}
                    onChange={e => updateSelectedNode({ blightLevel: parseInt(e.target.value) })}
                    className="w-full h-2 bg-stone-700 rounded-lg appearance-none cursor-pointer accent-purple-500"
                  />
                </div>
              </div>

              <TagSelector
                label="Local Resources"
                options={RESOURCES}
                selected={selectedNode.resources}
                onChange={tags => updateSelectedNode({ resources: tags })}
                color="green"
              />

              {selectedNode.id !== 'crossroads' && (
                <button
                  type="button"
                  onClick={() => deleteNode(selectedNode.id)}
                  className="w-full py-2.5 flex items-center justify-center gap-2 text-xs font-bold uppercase text-red-300 border border-red-900/50 bg-red-950/30 rounded-lg hover:bg-red-900/40 transition-colors"
                >
                  <Trash2 size={15} /> Delete Location
                </button>
              )}
            </div>
          ) : (
            <div className="hidden md:flex h-full flex-col items-center justify-center text-stone-600 text-center space-y-4 p-4">
              <Crosshair size={48} className="opacity-20" />
              <div>
                <p className="text-sm font-bold">No Location Selected</p>
                <p className="text-xs mt-1">Select a location from the list or map.</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
