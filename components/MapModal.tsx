import React, { useState, useEffect, useMemo } from 'react';
import { WorldMap } from './WorldMap';
import { WorldNode, Agent, StoryTreeNode, StoryTreeState } from '../types';
import { mapService } from '../services/mapService';
import { audioService } from '../services/audioService';
import { assetService } from '../services/assetService';
import { getStoryLocationMarkers } from '../services/storyTreeService';

interface MapModalProps {
  isOpen: boolean;
  onClose: () => void;
  nodes: Record<string, WorldNode>;
  playerAgent?: Agent;
  storyNodes?: StoryTreeNode[];
  storyTreeState?: StoryTreeState;
  initialFocusedLocationId?: string | null;
  onTravel?: (toNodeId: string) => void;
  onChooseStoryNode?: (nodeId: string) => void;
}

export const MapModal: React.FC<MapModalProps> = ({
  isOpen,
  onClose,
  nodes,
  playerAgent,
  storyNodes = [],
  storyTreeState,
  initialFocusedLocationId,
  onTravel,
  onChooseStoryNode,
}) => {
  const [selectedNodeId, setSelectedNodeId] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (isOpen) {
      if (initialFocusedLocationId && nodes[initialFocusedLocationId]) {
        setSelectedNodeId(initialFocusedLocationId);
      } else if (playerAgent) {
        setSelectedNodeId(playerAgent.locationId);
      }
    }
  }, [isOpen, playerAgent, initialFocusedLocationId, nodes]);

  const storyLocationMarkers = useMemo(() => {
    if (!storyTreeState || storyNodes.length === 0) return {};
    return getStoryLocationMarkers(storyNodes, storyTreeState, playerAgent);
  }, [storyNodes, storyTreeState, playerAgent]);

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
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-[#0b0907]/85 backdrop-blur-md">
      <div
        data-testid="map-hub-modal"
        className="relative w-full max-w-2xl bg-[#1b1612] rounded-2xl shadow-2xl border border-[#e8ce9e]/16 flex flex-col max-h-[90vh] overflow-hidden"
      >
        {/* Header */}
        <div className="flex justify-between items-center px-5 py-4 border-b border-[#e8ce9e]/14 bg-[#241d17]">
          <div>
            <h2 className="text-lg font-serif text-[#f4ead5] font-semibold tracking-tight">
              World Map
            </h2>
            <p className="text-[11px] text-[#b6a68d]">
              Select a neighboring realm, city, town, or wild biome to travel
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close World Map"
            className="text-[#b6a68d] hover:text-[#f4ead5] p-1.5 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/16 transition-colors cursor-pointer"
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
        <div className="p-4 sm:p-5 flex-1 overflow-y-auto space-y-5 bg-[#120f0c]">
          <div className="max-w-xl mx-auto">
            <WorldMap
              nodes={nodes}
              activeNodeId={currentLocationId}
              selectedNodeId={selectedNodeId}
              reachableNodeIds={reachableNodeIds}
              storyLocationMarkers={storyLocationMarkers}
              onNodeClick={handleNodeClick}
            />
          </div>

          {/* Destination List */}
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-widest text-[#b6a68d] mb-2.5">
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
                        ? 'bg-[#241d17] border-[#dfb563]'
                        : isReachable
                        ? 'bg-[#1b1612] border-[#59a976]/40 hover:border-[#dfb563]/60'
                        : 'bg-[#1b1612] border-[#e8ce9e]/12 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-serif font-semibold text-[#f4ead5] truncate">
                          {node.name}
                        </span>
                        <span className="text-[9px] font-mono uppercase text-[#b6a68d] shrink-0">
                          · {stageBg.label}
                        </span>
                      </div>
                      <div className="text-[10px] text-[#b6a68d]/80 truncate mt-0.5">
                        {node.type} · {isCurrent ? 'Current' : isReachable ? '1 Turn Travel' : 'Connected via roads'}
                        {storyLocationMarkers[node.id]?.activeNode ? (
                          <span className="text-[#dfb563] font-medium">
                            {' '}· ★ {storyLocationMarkers[node.id].activeNode!.title}
                          </span>
                        ) : (storyLocationMarkers[node.id]?.availableNodes?.length || 0) > 0 ? (
                          <span className="text-[#ecc981]">
                            {' '}· ★ {storyLocationMarkers[node.id].availableNodes[0].title}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    {isCurrent ? (
                      <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#6c9be8] shrink-0 whitespace-nowrap">
                        Current
                      </span>
                    ) : isReachable ? (
                      <button
                        type="button"
                        data-testid={`map-travel-${node.id}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleTravelClick(node.id);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#dfb563] hover:bg-[#ecc981] text-[#120f0c] font-semibold text-[10px] uppercase tracking-wider shrink-0 transition-colors cursor-pointer whitespace-nowrap"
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
        <div className="px-5 py-3.5 bg-[#241d17] border-t border-[#e8ce9e]/14">
          {selectedNode ? (
            <div className="flex flex-col gap-2">
              <div className="flex justify-between items-start gap-3">
                <div className="min-w-0">
                  <h3 className="text-base font-serif font-semibold text-[#f4ead5] truncate">{selectedNode.name}</h3>
                  <p className="text-[11px] text-[#dfb563]">
                    {selectedNode.type} ·{' '}
                    {assetService.resolveStageBackground(
                      selectedNode.backgroundImage,
                      `${selectedNode.name} ${selectedNode.type}`,
                      undefined,
                      selectedNode.environmentTheme
                    ).label}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-[11px] text-[#b6a68d] capitalize">
                    Faction: {selectedNode.controllingFaction}
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-[#f4ead5]">
                    Stability {selectedNode.stability}%
                  </div>
                </div>
              </div>

              <p className="text-xs text-[#b6a68d] leading-relaxed">{selectedNode.description}</p>

              {/* Story Focus Hook on Selected Location */}
              {(() => {
                const marker = storyLocationMarkers[selectedNode.id];
                const linkedFocus = marker?.activeNode || marker?.availableNodes?.[0];
                if (!linkedFocus) return null;
                return (
                  <div className="mt-1 p-2.5 rounded-lg bg-[#120f0c] border border-[#dfb563]/35 flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[10px] font-mono uppercase text-[#dfb563]">
                        {marker?.activeNode ? '★ Active Story Focus' : '★ Story Focus Available'}
                      </div>
                      <div className="text-xs font-serif font-semibold text-[#f4ead5] truncate">
                        {linkedFocus.title}
                      </div>
                    </div>
                    {onChooseStoryNode && (
                      <button
                        type="button"
                        data-testid={`map-trigger-story-${linkedFocus.id}`}
                        onClick={() => {
                          onClose();
                          onChooseStoryNode(linkedFocus.id);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#dfb563] hover:bg-[#ecc981] text-[#120f0c] font-semibold text-[11px] uppercase tracking-wider cursor-pointer transition-colors shrink-0 whitespace-nowrap"
                      >
                        Trigger Event
                      </button>
                    )}
                  </div>
                );
              })()}

              {selectedNodeId !== currentLocationId && (
                <div className="mt-1 pt-2 border-t border-[#e8ce9e]/12">
                  {travelCheck?.allowed ? (
                    <div className="flex items-center justify-between">
                      <div className="text-xs text-[#b6a68d]">
                        Cost{' '}
                        <span className="text-[#f4ead5] font-mono font-semibold tabular-nums">
                          {travelCheck.cost?.turns || 1} Turn
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleTravelClick(selectedNodeId)}
                        className="px-4 py-1.5 bg-[#dfb563] text-[#120f0c] font-semibold uppercase tracking-wider text-xs rounded-lg hover:bg-[#ecc981] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Travel Here
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between opacity-80">
                      <div className="text-xs text-[#cf564e] font-medium">
                        {travelCheck?.reason || 'Cannot travel here directly.'}
                      </div>
                      <button
                        type="button"
                        disabled
                        className="px-3.5 py-1.5 bg-[#120f0c] text-[#b6a68d]/60 border border-[#e8ce9e]/14 font-semibold uppercase tracking-wider text-xs rounded-lg cursor-not-allowed whitespace-nowrap"
                      >
                        Locked
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-center h-full text-[#b6a68d] text-xs">
              Select a location to view details.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
