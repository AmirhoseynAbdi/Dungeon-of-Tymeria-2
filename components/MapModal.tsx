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

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        audioService.playUiSound('click');
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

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
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md">
      <div className="relative w-full max-w-2xl bg-[#111316] rounded-2xl shadow-2xl border border-white/12 flex flex-col max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="flex justify-between items-center px-5 py-4 border-b border-white/10 bg-[#16191e]">
          <div>
            <h2 className="text-lg font-serif text-[#f3efe7] font-semibold tracking-tight">
              World Map
            </h2>
            <p className="text-[11px] text-stone-400">
              Select a neighboring realm, city, town, or wild biome to travel
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close World Map"
            className="text-stone-400 hover:text-white p-1.5 rounded-lg bg-[#0b0d0e] border border-white/10 transition-colors"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-5 w-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Map + Quick Destination Directory */}
        <div className="p-4 sm:p-5 flex-1 overflow-y-auto space-y-5 bg-[#0b0d0e]">
          <div className="max-w-xl mx-auto">
            <WorldMap
              nodes={nodes}
              activeNodeId={currentLocationId}
              selectedNodeId={selectedNodeId}
              reachableNodeIds={reachableNodeIds}
              onNodeClick={handleNodeClick}
            />
          </div>

          {/* Destination Chips */}
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-widest text-stone-500 mb-2.5">
              Realm Destinations ({allNodes.length})
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {allNodes.map((node) => {
                const isCurrent = node.id === currentLocationId;
                const isReachable = reachableNodeIds.includes(node.id);
                const isSelected = node.id === selectedNodeId;
                const stageBg = assetService.resolveStageBackground(
                  node.backgroundImage,
                  `${node.name} ${node.type}`,
                  undefined,
                  node.environmentTheme
                );
                return (
                  <div
                    key={node.id}
                    onClick={() => handleNodeClick(node.id)}
                    className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[#16191e] border-[#d9b664]'
                        : isReachable
                        ? 'bg-[#111316] border-emerald-500/35 hover:border-[#d9b664]/60'
                        : 'bg-[#111316] border-white/8 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-serif font-semibold text-[#f3efe7] truncate">
                          {node.name}
                        </span>
                        <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-[#0b0d0e] border border-white/10 text-stone-300 shrink-0">
                          {stageBg.label}
                        </span>
                      </div>
                      <div className="text-[10px] text-stone-500 truncate mt-0.5">
                        {node.type} · {isCurrent ? 'Current' : isReachable ? '1 Turn Travel' : 'Connected via roads'}
                      </div>
                    </div>

                    {isCurrent ? (
                      <span className="text-[10px] font-medium uppercase text-sky-300 px-2 py-0.5 rounded bg-sky-950/50 border border-sky-500/30 shrink-0">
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
                        className="px-2.5 py-1 rounded-lg bg-[#d9b664] hover:bg-[#e5c77e] text-[#0b0d0e] font-semibold text-[10px] uppercase tracking-wider shrink-0 transition-colors"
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
        <div className="px-5 py-3.5 bg-[#16191e] border-t border-white/10">
          {selectedNode ? (
            <div className="flex flex-col gap-2">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="text-base font-serif font-semibold text-[#f3efe7]">{selectedNode.name}</h3>
                  <p className="text-[11px] text-[#d9b664]">
                    {selectedNode.type} ·{' '}
                    {assetService.resolveStageBackground(
                      selectedNode.backgroundImage,
                      `${selectedNode.name} ${selectedNode.type}`,
                      undefined,
                      selectedNode.environmentTheme
                    ).label}
                  </p>
                </div>
                <div className="text-right">
                  <div className="text-[11px] text-stone-400 capitalize">
                    Faction: {selectedNode.controllingFaction}
                  </div>
                  {selectedNode.blightLevel > 0 && (
                    <div className="text-[11px] font-mono text-rose-400">
                      Blight {selectedNode.blightLevel}%
                    </div>
                  )}
                </div>
              </div>

              <p className="text-xs text-stone-400 leading-relaxed">{selectedNode.description}</p>

              {selectedNodeId !== currentLocationId && (
                <div className="mt-1 pt-2 border-t border-white/8">
                  {travelCheck?.allowed ? (
                    <div className="flex items-center justify-between">
                      <div className="text-xs text-stone-400">
                        Cost{' '}
                        <span className="text-stone-100 font-mono font-semibold">
                          {travelCheck.cost?.turns || 1} Turn
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleTravelClick(selectedNodeId)}
                        className="px-4 py-1.5 bg-[#d9b664] text-[#0b0d0e] font-semibold uppercase tracking-wider text-xs rounded-lg hover:bg-[#e5c77e] transition-colors"
                      >
                        Travel Here
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between opacity-75">
                      <div className="text-xs text-rose-400 font-medium">
                        {travelCheck?.reason || 'Cannot travel here directly.'}
                      </div>
                      <button
                        type="button"
                        disabled
                        className="px-3.5 py-1.5 bg-[#0b0d0e] text-stone-500 border border-white/10 font-semibold uppercase tracking-wider text-xs rounded-lg cursor-not-allowed"
                      >
                        Locked
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-center h-full text-stone-500 text-xs">
              Select a location to view details.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
