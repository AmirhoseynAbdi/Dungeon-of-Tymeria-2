
import React, { useMemo, useRef, useEffect, useState, useLayoutEffect } from 'react';
import { Agent, WorldNode } from '../types';
import { assetService } from '../services/assetService';
import { MapPin, ZoomIn, ZoomOut, Maximize, Home, Mountain, Church, TowerControl, ShieldAlert, User } from 'lucide-react';

interface LocationExplorerProps {
  location: WorldNode;
  agents: Agent[];
  onAgentClick: (agentId: string) => void;
}

export const LocationExplorer: React.FC<LocationExplorerProps> = ({ location, agents, onAgentClick }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  
  // Transform State
  const [transform, setTransform] = useState({ x: 0, y: 0, scale: 1 });
  const [isInteractionActive, setIsInteractionActive] = useState(false); // Visual cue only
  
  // Refs for Logic (Mutable without render)
  const isDraggingRef = useRef(false);
  const dragStartPos = useRef<{x: number, y: number} | null>(null);
  const activePointers = useRef<Map<number, { x: number, y: number }>>(new Map());
  const prevPinchInfo = useRef<{ dist: number } | null>(null);
  const DRAG_THRESHOLD = 5;

  // Distribute agents into 9 districts
  const districts = useMemo(() => {
    if (!location) return Array(9).fill(null).map(() => []);
    const grid: Agent[][] = Array(9).fill(null).map(() => []);
    agents.forEach(agent => {
        if (!agent) return;
        // Group by Name to keep same-type mobs together
        const key = agent.name; 
        const hash = key.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
        // Salt with location ID so they aren't always in the same grid index across different maps
        const locHash = location.id.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
        const districtIndex = (hash + locHash) % 9;
        grid[districtIndex].push(agent);
    });
    return grid;
  }, [location?.id, agents]);

  // Initial Centering using layout effect to prevent flash
  useLayoutEffect(() => {
    if (containerRef.current) {
        const { clientWidth, clientHeight } = containerRef.current;
        setTransform({ 
            x: -clientWidth * 0.5, 
            y: -clientHeight * 0.25, 
            scale: 1 
        });
    }
  }, [location?.id]); 

  if (!location) {
      return <div className="w-full h-full bg-black flex items-center justify-center text-stone-500">Loading Location...</div>;
  }

  // --- POINTER LOGIC ---

  const handlePointerDown = (e: React.PointerEvent) => {
      activePointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      
      if (activePointers.current.size === 1) {
          dragStartPos.current = { x: e.clientX, y: e.clientY };
          isDraggingRef.current = false;
          setIsInteractionActive(true);
      } else if (activePointers.current.size === 2) {
          isDraggingRef.current = false;
          prevPinchInfo.current = null;
          e.currentTarget.setPointerCapture(e.pointerId); // Capture for pinch
      }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
      if (!activePointers.current.has(e.pointerId)) return;
      
      const prevPoint = activePointers.current.get(e.pointerId)!;
      const currentPoint = { x: e.clientX, y: e.clientY };
      activePointers.current.set(e.pointerId, currentPoint);

      // Check Drag Threshold
      if (!isDraggingRef.current && dragStartPos.current && activePointers.current.size === 1) {
          const dist = Math.hypot(currentPoint.x - dragStartPos.current.x, currentPoint.y - dragStartPos.current.y);
          if (dist > DRAG_THRESHOLD) {
              isDraggingRef.current = true;
              e.currentTarget.setPointerCapture(e.pointerId); // Capture once dragging confirmed
          }
      }

      // PINCH (Zoom)
      if (activePointers.current.size === 2) {
          const points = Array.from(activePointers.current.values());
          const p1 = points[0] as { x: number, y: number };
          const p2 = points[1] as { x: number, y: number };
          const curDist = Math.hypot(p1.x - p2.x, p1.y - p2.y);
          
          if (prevPinchInfo.current && containerRef.current) {
              const rect = containerRef.current.getBoundingClientRect();
              const midX_client = (p1.x + p2.x) / 2;
              const midY_client = (p1.y + p2.y) / 2;
              const focalX = midX_client - rect.left;
              const focalY = midY_client - rect.top;
              const distDelta = curDist - prevPinchInfo.current.dist;
              const zoomSensitivity = 0.005;
              const targetScale = transform.scale + (distDelta * zoomSensitivity);
              const newScale = Math.min(4, Math.max(0.5, targetScale));
              const ratio = newScale / transform.scale;
              const newX = focalX - (focalX - transform.x) * ratio;
              const newY = focalY - (focalY - transform.y) * ratio;

              setTransform({ x: newX, y: newY, scale: newScale });
          }
          prevPinchInfo.current = { dist: curDist };
      }
      // PAN (Drag)
      else if (activePointers.current.size === 1 && isDraggingRef.current) {
          const deltaX = currentPoint.x - prevPoint.x;
          const deltaY = currentPoint.y - prevPoint.y;
          setTransform(prev => ({ ...prev, x: prev.x + deltaX, y: prev.y + deltaY }));
      }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      activePointers.current.delete(e.pointerId);
      
      if (activePointers.current.size === 0) {
          setIsInteractionActive(false);
          dragStartPos.current = null;
          // Delay resetting drag flag slightly so onClick can check it
          setTimeout(() => {
              isDraggingRef.current = false;
          }, 50);
      } else if (activePointers.current.size < 2) {
          prevPinchInfo.current = null;
      }
  };

  const handleClickAgent = (agentId: string, e: React.MouseEvent) => {
      e.stopPropagation();
      // If we were dragging, do NOT trigger click
      if (!isDraggingRef.current) {
          onAgentClick(agentId);
      }
  };

  const handleWheel = (e: React.WheelEvent) => {
      const intensity = 0.001;
      const newScale = Math.min(4, Math.max(0.5, transform.scale - e.deltaY * intensity));
      if (containerRef.current) {
          const rect = containerRef.current.getBoundingClientRect();
          const focalX = rect.width / 2;
          const focalY = rect.height / 2;
          const ratio = newScale / transform.scale;
          const newX = focalX - (focalX - transform.x) * ratio;
          const newY = focalY - (focalY - transform.y) * ratio;
          setTransform({ x: newX, y: newY, scale: newScale });
      }
  };

  const handleReset = () => {
      if (containerRef.current) {
          const { clientWidth, clientHeight } = containerRef.current;
          setTransform({ 
              x: -clientWidth * 0.5, 
              y: -clientHeight * 0.25, 
              scale: 1 
          });
      }
  };

  const handleZoomBtn = (direction: 'in' | 'out') => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const focalX = rect.width / 2;
      const focalY = rect.height / 2;
      const step = 0.4;
      const targetScale = direction === 'in' 
          ? transform.scale + step 
          : transform.scale - step;
      const newScale = Math.min(4, Math.max(0.5, targetScale));
      const ratio = newScale / transform.scale;
      const newX = focalX - (focalX - transform.x) * ratio;
      const newY = focalY - (focalY - transform.y) * ratio;
      setTransform({ x: newX, y: newY, scale: newScale });
  };

  const getAgentStyle = (agent: Agent) => {
      let border = 'border-stone-400/50';
      let shadow = 'shadow-[0_4px_10px_rgba(0,0,0,0.5)]';
      let shape = 'rounded-full'; 
      let scale = 'scale-100';
      let icon = null;

      if (agent.type === 'CITY' || agent.type === 'NPC') {
          switch (agent.role) {
              case 'FARM':
                  border = 'border-green-500';
                  shape = 'rounded-md'; 
                  icon = <Home size={16} className="text-green-900" />;
                  break;
              case 'MINE':
                  border = 'border-stone-500';
                  shape = 'rounded-md';
                  icon = <Mountain size={16} className="text-stone-800" />;
                  break;
              case 'TEMPLE':
                  border = 'border-yellow-200';
                  shape = 'rounded-t-full rounded-b-md'; 
                  icon = <Church size={16} className="text-yellow-900" />;
                  break;
              case 'TOWER':
                  border = 'border-purple-400';
                  shape = 'rounded-none'; 
                  icon = <TowerControl size={16} className="text-purple-900" />;
                  scale = 'scale-110';
                  break;
              case 'BOSS':
                  border = 'border-yellow-500 border-4';
                  scale = 'scale-125';
                  break;
              case 'MERCHANT':
                  border = 'border-yellow-600';
                  break;
              case 'GUARD':
                  border = 'border-stone-300';
                  icon = <ShieldAlert size={16} className="text-stone-800" />;
                  break;
          }
      }
      
      if (agent.type === 'MONSTER' && agent.role !== 'BOSS') {
          border = 'border-red-500/50';
      }

      return { border, shadow, shape, scale, icon };
  };

  return (
    <div className="relative w-full h-full bg-black overflow-hidden select-none">
      
      {/* MAP CANVAS */}
      <div 
        ref={containerRef}
        className={`w-full h-full relative touch-none ${isInteractionActive ? 'cursor-grabbing' : 'cursor-grab'}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerUp}
        onWheel={handleWheel}
        onDoubleClick={handleReset}
      >
        <div 
            style={{ 
                width: '200%', 
                height: '150%', 
                transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})`,
                transformOrigin: '0 0',
                transition: isInteractionActive ? 'none' : 'transform 0.3s cubic-bezier(0.25, 0.46, 0.45, 0.94)'
            }}
            className="grid grid-cols-3 grid-rows-3 relative bg-stone-900 shadow-2xl"
        >
            <div className="absolute inset-0 pointer-events-none">
                <img 
                    src={assetService.getBackgroundUrl(location.backgroundImage)} 
                    className="w-full h-full object-cover opacity-60" 
                    alt={location.name}
                    draggable={false}
                    onError={(e) => {
                        e.currentTarget.style.display = 'none'; // Hide broken background
                    }}
                />
                {/* Fallback pattern if image fails */}
                <div className="absolute inset-0 opacity-10 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] pointer-events-none"></div>
                <div className="absolute inset-0 border-2 border-stone-800/20 grid grid-cols-3 grid-rows-3">
                    {Array.from({length: 9}).map((_, i) => (
                        <div key={i} className="border border-stone-800/10"></div>
                    ))}
                </div>
            </div>

            {districts.map((districtAgents, idx) => (
                <div key={idx} className="relative p-4 flex flex-wrap content-center items-center justify-center gap-6 z-10 pointer-events-none">
                    {idx === 4 && (
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-20">
                            <MapPin size={100} className="text-white" />
                        </div>
                    )}

                    {districtAgents.map(agent => {
                        const style = getAgentStyle(agent);
                        
                        return (
                            <button
                                key={agent.id}
                                onClick={(e) => handleClickAgent(agent.id, e)}
                                className={`relative flex flex-col items-center group transition-transform active:scale-95 pointer-events-auto touch-manipulation ${style.scale}`}
                            >
                                {/* SCALED UP AVATAR SIZE: w-14 -> w-16 md:w-32 */}
                                <div className={`
                                    w-16 h-16 md:w-32 md:h-32 border-2 md:border-4 overflow-hidden bg-stone-800 transition-colors relative flex items-center justify-center
                                    ${style.border} ${style.shadow} ${style.shape}
                                    group-hover:border-white
                                `}>
                                    <img 
                                        src={assetService.getAvatarUrl(agent.icon)} 
                                        className="w-full h-full object-cover" 
                                        draggable={false}
                                        onError={(e) => {
                                            e.currentTarget.style.display = 'none'; // Hide broken image
                                        }}
                                    />
                                    {/* Fallback Icon if image fails/loads */}
                                    <div className="absolute z-[-1] text-stone-600">
                                        <User size={32} />
                                    </div>

                                    {style.icon && (
                                        <div className="absolute bottom-0 right-0 bg-white/80 p-1 md:p-2 rounded-tl-md transform scale-125 origin-bottom-right z-10">
                                            {style.icon}
                                        </div>
                                    )}
                                </div>
                                <div className="mt-1 md:mt-2 px-3 py-1 bg-black/70 rounded-full text-xs md:text-sm font-bold text-white border border-stone-700 backdrop-blur-sm truncate max-w-[100px] md:max-w-[150px] shadow-md group-hover:bg-black/90">
                                    {agent.name}
                                </div>
                                {agent.role === 'MERCHANT' && <div className="absolute -top-1 -right-1 bg-yellow-600 text-[10px] md:text-sm w-6 h-6 md:w-8 md:h-8 flex items-center justify-center rounded-full border border-black text-white font-bold">$</div>}
                                {agent.role === 'BOSS' && <div className="absolute -top-3 -right-2 bg-red-600 text-[10px] md:text-sm px-2 py-0.5 rounded border border-black text-white font-bold shadow-lg animate-pulse">BOSS</div>}
                            </button>
                        );
                    })}
                </div>
            ))}
        </div>
      </div>

      {/* CONTROLS OVERLAY */}
      <div className="absolute bottom-24 right-4 flex flex-col gap-2 z-20">
          <button 
            onClick={() => handleZoomBtn('in')}
            className="w-12 h-12 bg-stone-900/80 backdrop-blur text-white border border-stone-700 rounded-full flex items-center justify-center shadow-lg active:scale-95 transition-all hover:bg-stone-800"
          >
              <ZoomIn size={24} />
          </button>
          <button 
            onClick={() => handleZoomBtn('out')}
            className="w-12 h-12 bg-stone-900/80 backdrop-blur text-white border border-stone-700 rounded-full flex items-center justify-center shadow-lg active:scale-95 transition-all hover:bg-stone-800"
          >
              <ZoomOut size={24} />
          </button>
          <button 
            onClick={handleReset}
            className="w-12 h-12 bg-rpg-gold/90 text-black border border-yellow-600 rounded-full flex items-center justify-center shadow-lg active:scale-95 transition-all mt-2 hover:bg-white"
            title="Reset View"
          >
              <Maximize size={24} />
          </button>
      </div>

      <div className="absolute bottom-20 left-0 w-full text-center pointer-events-none opacity-50">
          <span className="text-[10px] md:text-xs text-white uppercase tracking-widest drop-shadow-md">
              Pinch to Zoom • Double Tap to Reset
          </span>
      </div>
    </div>
  );
};
