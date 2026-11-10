import React, { useState, useEffect } from 'react';
import { WorldMap } from './WorldMap';
import { WorldNode, Agent } from '../types';
import { mapService } from '../services/mapService';
import { audioService } from '../services/audioService';
import { assetService } from '../services/assetService';

interface MapModalProps {
  isOpen: boolean;
  onClose: () => void;
  nodes: Record<string, WorldNode>;
  playerAgent?: Agent;
  onTravel?: (toNodeId: string) => void;
}

export const MapModal: React.FC<MapModalProps> = ({
  isOpen,
  onClose,
  nodes,
  playerAgent,
  onTravel,
}) => {
  const [selectedNodeId, setSelectedNodeId] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (isOpen && playerAgent) {
      setSelectedNodeId(playerAgent.locationId);
    }
  }, [isOpen, playerAgent]);

  if (!isOpen) return null;

  const handleNodeClick = (nodeId: string) => {
    setSelectedNodeId(nodeId);
    audioService.playUiSound('click');
  };

  const selectedNode = selectedNodeId ? nodes[selectedNodeId] : null;
  const currentLocationId = playerAgent?.locationId;
  const reachableNodeIds = currentLocationId
    ? mapService.getValidNeighbors(currentLocationId, nodes)
    : [];

  const handleTravelClick = (targetId?: string) => {
    const destId = targetId || selectedNodeId;
    if (onTravel && destId) {
      onTravel(destId);
      onClose();
    }
  };

  let travelCheck = null;
  if (playerAgent && selectedNodeId) {
    travelCheck = mapService.canTravel(playerAgent, selectedNodeId, nodes);
  }

  const allNodes: WorldNode[] = Object.values(nodes);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-black/90 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl bg-rpg-slate rounded-lg shadow-2xl border border-gray-700 flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex justify-between items-center px-4 py-3 border-b border-gray-700 bg-gray-800">
          <div>
            <h2 className="text-lg sm:text-xl font-serif text-rpg-gold font-bold tracking-widest uppercase">
              World Map & Realms
            </h2>
            <p className="text-[11px] text-gray-400">
              Select a neighboring realm, city, town, or wild biome to travel
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close World Map"
            className="text-gray-400 hover:text-white p-2 rounded hover:bg-white/10 transition-colors"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-6 w-6"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        {/* Map + Quick Destination Directory */}
        <div className="p-3 sm:p-4 flex-1 overflow-y-auto space-y-4">
          <div className="max-w-md mx-auto">
            <WorldMap
              nodes={nodes}
              activeNodeId={currentLocationId}
              selectedNodeId={selectedNodeId}
              reachableNodeIds={reachableNodeIds}
              onNodeClick={handleNodeClick}
            />
          </div>

          {/* Quick-Select Destination Chips (Cities, Towns, & Biomes) */}
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-2">
              Realm Destinations ({allNodes.length})
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {allNodes.map((node) => {
                const isCurrent = node.id === currentLocationId;
                const isReachable = reachableNodeIds.includes(node.id);
                const isSelected = node.id === selectedNodeId;
                const biome = assetService.resolveBiome(
                  `${node.backgroundImage || ''} ${node.name} ${node.type}`
                );
                return (
                  <div
                    key={node.id}
                    onClick={() => handleNodeClick(node.id)}
                    className={`flex items-center justify-between gap-2 p-2.5 rounded-lg border cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-gray-800 border-rpg-gold shadow-md'
                        : isReachable
                        ? 'bg-gray-900/90 border-emerald-700/50 hover:border-rpg-gold/70'
                        : 'bg-gray-900/50 border-gray-800 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-serif font-bold text-white truncate">
                          {node.name}
                        </span>
                        <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-black/60 border border-gray-700 text-amber-300 shrink-0">
                          {biome}
                        </span>
                      </div>
                      <div className="text-[10px] text-gray-400 truncate">
                        {node.type} • {isCurrent ? 'Current Location' : isReachable ? '1 Turn Travel' : 'Connected via roads'}
                      </div>
                    </div>

                    {isCurrent ? (
                      <span className="text-[10px] font-bold uppercase text-sky-300 px-2 py-1 rounded bg-sky-950/60 border border-sky-800 shrink-0">
                        Here
                      </span>
                    ) : isReachable ? (
                      <button
                        type="button"
                        data-testid={`map-travel-${node.id}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleTravelClick(node.id);
                        }}
                        className="px-2.5 py-1 rounded bg-rpg-gold hover:bg-amber-300 text-black font-bold text-[10px] uppercase tracking-wider shrink-0 transition-colors"
                      >
                        Travel
                      </button>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Selection Details / Travel UI */}
        <div className="p-3 sm:p-4 bg-gray-800 border-t border-gray-700">
          {selectedNode ? (
            <div className="flex flex-col gap-2">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-white">{selectedNode.name}</h3>
                  <p className="text-xs text-rpg-gold uppercase tracking-wide">
                    {selectedNode.type} • Biome:{' '}
                    {assetService.resolveBiome(
                      `${selectedNode.backgroundImage || ''} ${selectedNode.name} ${selectedNode.type}`
                    )}
                  </p>
                </div>
                <div className="text-right">
                  <div className="text-xs text-gray-400 capitalize">
                    Faction: {selectedNode.controllingFaction}
                  </div>
                  {selectedNode.blightLevel > 0 && (
                    <div className="text-xs text-purple-400 font-bold">
                      Blight: {selectedNode.blightLevel}%
                    </div>
                  )}
                </div>
              </div>

              <p className="text-xs sm:text-sm text-gray-300 italic">{selectedNode.description}</p>

              {/* Travel Controls */}
              {selectedNodeId !== currentLocationId && (
                <div className="mt-1 pt-2 border-t border-gray-700">
                  {travelCheck?.allowed ? (
                    <div className="flex items-center justify-between">
                      <div className="text-xs text-gray-300">
                        Cost:{' '}
                        <span className="text-white font-bold">
                          {travelCheck.cost?.turns || 1} Turn
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleTravelClick(selectedNodeId)}
                        className="px-5 py-1.5 bg-rpg-gold text-black font-bold uppercase tracking-wider text-xs rounded hover:bg-white transition-colors shadow-lg"
                      >
                        Travel Here
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between opacity-75">
                      <div className="text-xs text-red-400 font-bold uppercase">
                        {travelCheck?.reason || 'Cannot travel here directly.'}
                      </div>
                      <button
                        type="button"
                        disabled
                        className="px-4 py-1.5 bg-gray-700 text-gray-500 font-bold uppercase tracking-wider text-xs rounded cursor-not-allowed"
                      >
                        Travel Locked
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-center h-full text-gray-500 text-sm italic">
              Select a location to view details.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
