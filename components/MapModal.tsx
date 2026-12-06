import React, { useState, useEffect, useMemo, useRef } from 'react';
import { WorldMap } from './WorldMap';
import { WorldNode, Agent, StoryTreeNode, StoryTreeState } from '../types';
import { mapService } from '../services/mapService';
import { audioService } from '../services/audioService';
import { assetService } from '../services/assetService';
import { getPackMapTitle } from '../services/packContentService';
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

function formatFactionName(raw?: string): string {
  if (!raw) return 'Neutral';
  const upper = raw.trim().toUpperCase();
  if (upper === 'GCPD') return 'GCPD';
  return raw
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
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
  const wasOpenRef = useRef(false);

  // Only initialize selection when the modal opens or when an explicit focused location changes.
  // Never reset the user's clicked pin just because playerAgent or nodes re-render.
  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current;
    wasOpenRef.current = isOpen;

    if (!isOpen) return;

    if (initialFocusedLocationId && nodes[initialFocusedLocationId]) {
      setSelectedNodeId(initialFocusedLocationId);
      return;
    }

    if (justOpened) {
      if (playerAgent?.locationId && nodes[playerAgent.locationId]) {
        setSelectedNodeId(playerAgent.locationId);
      } else {
        const firstId = Object.keys(nodes)[0];
        setSelectedNodeId(firstId);
      }
      return;
    }

    if (selectedNodeId && !nodes[selectedNodeId]) {
      setSelectedNodeId(playerAgent?.locationId || Object.keys(nodes)[0]);
    }
  }, [isOpen, initialFocusedLocationId, playerAgent?.locationId, nodes, selectedNodeId]);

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

  // Sort reachable destinations first, then current location, then remaining locations
  const sortedNodes: WorldNode[] = (Object.values(nodes) as WorldNode[]).sort((a, b) => {
    const rank = (n: WorldNode) => {
      if (reachableNodeIds.includes(n.id)) return 0;
      if (n.id === currentLocationId) return 1;
      return 2;
    };
    const diff = rank(a) - rank(b);
    if (diff !== 0) return diff;
    return a.name.localeCompare(b.name);
  });

  const mapTitle = getPackMapTitle(assetService.getPackAssetTheme());

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[100] flex items-center justify-center p-2.5 sm:p-4 bg-[#090706]/85 backdrop-blur-md"
    >
      <div
        data-testid="map-hub-modal"
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-5xl bg-[#14100d] rounded-2xl shadow-[0_24px_64px_rgba(0,0,0,0.75)] flex flex-col max-h-[92vh] overflow-hidden"
      >
        {/* Borderless Header */}
        <div className="flex justify-between items-center px-4 sm:px-6 py-3.5 bg-[#1d1712] shrink-0">
          <div>
            <h2 className="text-base sm:text-lg font-serif text-[#f4ead5] font-semibold tracking-tight">
              {mapTitle}
            </h2>
            <p className="text-[11px] text-[#b6a68d]">
              Click any pin on the map or pick a neighboring destination to travel
            </p>
          </div>
          <button
            type="button"
            data-testid="close-map-btn"
            onClick={onClose}
            aria-label="Close World Map"
            className="text-[#b6a68d] hover:text-[#f4ead5] p-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] transition-colors cursor-pointer"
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

        {/* Responsive 2-Column Body on Desktop, Stacked Scroll on Mobile */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden bg-[#120f0c]">
          {/* Left Pane: Full Interactive World Map */}
          <div className="p-3.5 sm:p-5 lg:w-[56%] flex items-center justify-center shrink-0">
            <div className="w-full max-w-[530px] mx-auto">
              <WorldMap
                nodes={nodes}
                activeNodeId={currentLocationId}
                selectedNodeId={selectedNodeId}
                reachableNodeIds={reachableNodeIds}
                storyLocationMarkers={storyLocationMarkers}
                onNodeClick={handleNodeClick}
              />
            </div>
          </div>

          {/* Right Pane: Selected Location Details + Realm Destinations */}
          <div className="flex-1 min-h-0 flex flex-col lg:overflow-hidden bg-[#16120e]">
            {/* Selected Location Details / Travel CTA */}
            <div className="px-4 sm:px-5 py-4 bg-[#1d1712] shrink-0">
              {selectedNode ? (
                <div className="flex flex-col gap-2.5">
                  <div className="flex justify-between items-start gap-3">
                    <div className="min-w-0">
                      <h3 className="text-sm sm:text-base font-serif font-semibold text-[#f4ead5] truncate">
                        {selectedNode.name}
                      </h3>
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
                      <div className="text-[11px] text-[#b6a68d]">
                        {formatFactionName(selectedNode.controllingFaction)}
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
                      <div className="mt-0.5 p-2.5 rounded-lg bg-[#120f0c] ring-1 ring-[#dfb563]/35 flex flex-wrap items-center justify-between gap-2">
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

                  {selectedNodeId !== currentLocationId ? (
                    <div className="mt-1 pt-2.5 bg-[#16120e] -mx-4 sm:-mx-5 px-4 sm:px-5 pb-0.5 rounded-b-none">
                      {travelCheck?.allowed ? (
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-xs text-[#b6a68d]">
                            Travel Cost{' '}
                            <span className="text-[#f4ead5] font-mono font-semibold tabular-nums">
                              {travelCheck.cost?.turns || 1} Turn
                            </span>
                          </div>
                          <button
                            type="button"
                            data-testid="map-selected-travel-btn"
                            onClick={() => handleTravelClick(selectedNodeId)}
                            className="px-4 py-1.5 bg-[#dfb563] text-[#120f0c] font-semibold uppercase tracking-wider text-xs rounded-lg hover:bg-[#ecc981] transition-colors cursor-pointer whitespace-nowrap"
                          >
                            Travel Here
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-2 opacity-85">
                          <div className="text-xs text-[#cf564e] font-medium">
                            {travelCheck?.reason || 'Not directly connected — travel via a neighboring road.'}
                          </div>
                          <button
                            type="button"
                            disabled
                            className="px-3 py-1.5 bg-white/[0.04] text-[#b6a68d]/60 font-semibold uppercase tracking-wider text-xs rounded-lg cursor-not-allowed whitespace-nowrap shrink-0"
                          >
                            Distant
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="mt-1 pt-2 flex items-center justify-between text-xs">
                      <span className="text-[#6c9be8] font-mono uppercase tracking-wider font-semibold">
                        Current Location
                      </span>
                      <span className="text-[#b6a68d] font-mono text-[11px]">
                        {reachableNodeIds.length} adjacent routes
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-[#b6a68d] text-xs py-2">
                  Select a location on the map to inspect details or travel.
                </div>
              )}
            </div>

            {/* Borderless Destination Directory */}
            <div className="p-3.5 sm:p-4 flex-1 lg:overflow-y-auto space-y-2">
              <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-widest text-[#b6a68d] mb-1.5 px-1">
                <span>Destinations ({sortedNodes.length})</span>
                <span className="text-[#59a976] font-mono">{reachableNodeIds.length} Reachable</span>
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {sortedNodes.map((node) => {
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
                      className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-[#2a221b] ring-1 ring-[#dfb563]/65'
                          : isReachable
                            ? 'bg-[#1b1a15] hover:bg-[#232018]'
                            : 'bg-[#191511]/85 opacity-75 hover:opacity-100 hover:bg-[#201b16]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          {isReachable && !isCurrent && (
                            <span
                              aria-hidden="true"
                              className="w-1.5 h-1.5 rounded-full bg-[#55c67a] shrink-0"
                            />
                          )}
                          {isCurrent && (
                            <span
                              aria-hidden="true"
                              className="w-1.5 h-1.5 rounded-full bg-[#dfb563] shrink-0"
                            />
                          )}
                          <span className="text-xs font-serif font-semibold text-[#f4ead5] truncate">
                            {node.name}
                          </span>
                        </div>
                        <div className="text-[10px] text-[#b6a68d]/85 truncate mt-0.5">
                          {stageBg.label} ·{' '}
                          {isCurrent ? 'You are here' : isReachable ? '1 Turn Travel' : 'Via neighboring route'}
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
        </div>
      </div>
    </div>
  );
};
