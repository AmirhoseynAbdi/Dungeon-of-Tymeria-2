
import React, { useState, useEffect } from 'react';
import { WorldMap } from './WorldMap';
import { WorldNode, Agent } from '../types';
import { mapService } from '../services/mapService';
import { audioService } from '../services/audioService';

interface MapModalProps {
  isOpen: boolean;
  onClose: () => void;
  nodes: Record<string, WorldNode>;
  playerAgent?: Agent;
  onTravel?: (toNodeId: string) => void;
}

export const MapModal: React.FC<MapModalProps> = ({ 
  isOpen, onClose, nodes, playerAgent, onTravel 
}) => {
  const [selectedNodeId, setSelectedNodeId] = useState<string | undefined>(undefined);

  // Initialize selection to player location when opening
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
  const reachableNodeIds = currentLocationId ? mapService.getValidNeighbors(currentLocationId, nodes) : [];

  const handleTravelClick = () => {
    if (onTravel && selectedNodeId) {
      onTravel(selectedNodeId);
      // Don't close immediately, let the parent handle updates or close if desired
      // But typically we close map after travel to show the new location
      onClose(); 
    }
  };

  // Check travel validity
  let travelCheck = null;
  if (playerAgent && selectedNodeId) {
     travelCheck = mapService.canTravel(playerAgent, selectedNodeId, nodes);
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/90 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg bg-rpg-slate rounded-lg shadow-2xl border border-gray-700 flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="flex justify-between items-center p-4 border-b border-gray-700 bg-gray-800">
          <h2 className="text-xl font-serif text-rpg-gold font-bold tracking-widest uppercase">World Map</h2>
          <button 
            onClick={onClose}
            className="text-gray-400 hover:text-white p-2 rounded hover:bg-white/10 transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Map Area */}
        <div className="p-4 flex-1 overflow-y-auto">
          <WorldMap 
            nodes={nodes} 
            activeNodeId={currentLocationId}
            selectedNodeId={selectedNodeId}
            reachableNodeIds={reachableNodeIds}
            onNodeClick={handleNodeClick} 
          />
        </div>

        {/* Selection Details / Travel UI */}
        <div className="p-4 bg-gray-800 border-t border-gray-700 min-h-[140px]">
           {selectedNode ? (
             <div className="flex flex-col gap-3">
                <div className="flex justify-between items-start">
                   <div>
                      <h3 className="text-lg font-bold text-white">{selectedNode.name}</h3>
                      <p className="text-xs text-rpg-gold uppercase tracking-wide">{selectedNode.type}</p>
                   </div>
                   <div className="text-right">
                      <div className="text-xs text-gray-400 capitalize">Faction: {selectedNode.controllingFaction}</div>
                      {selectedNode.blightLevel > 0 && <div className="text-xs text-purple-400 font-bold">Blight: {selectedNode.blightLevel}%</div>}
                   </div>
                </div>
                
                <p className="text-sm text-gray-400 italic">{selectedNode.description}</p>

                {/* Travel Controls */}
                {selectedNodeId !== currentLocationId && (
                   <div className="mt-2 pt-2 border-t border-gray-700">
                      {travelCheck?.allowed ? (
                        <div className="flex items-center justify-between">
                           <div className="text-xs text-gray-300">
                              Cost: <span className="text-white font-bold">{travelCheck.cost?.turns || 1} Turn</span>
                           </div>
                           <button 
                             onClick={handleTravelClick}
                             className="px-6 py-2 bg-rpg-gold text-black font-bold uppercase tracking-wider rounded hover:bg-white transition-colors shadow-lg animate-pulse"
                           >
                             Travel Here
                           </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between opacity-70">
                           <div className="text-xs text-red-400 font-bold uppercase">
                              {travelCheck?.reason || "Cannot travel here."}
                           </div>
                           <button disabled className="px-6 py-2 bg-gray-700 text-gray-500 font-bold uppercase tracking-wider rounded cursor-not-allowed">
                             Travel Locked
                           </button>
                        </div>
                      )}
                   </div>
                )}
                
                {selectedNodeId === currentLocationId && (
                   <div className="mt-2 text-center text-xs text-blue-300 font-bold uppercase tracking-widest border-t border-gray-700 pt-2">
                      Current Location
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
