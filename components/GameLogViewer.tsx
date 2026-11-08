
import React, { useRef, useEffect } from 'react';
import { GameLogEntry } from '../types';

interface GameLogViewerProps {
  logs: GameLogEntry[];
}

export const GameLogViewer: React.FC<GameLogViewerProps> = ({ logs }) => {
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const getLogColor = (type: GameLogEntry['type']) => {
    switch (type) {
        case 'system': return 'text-rpg-gold';
        case 'error': return 'text-red-400';
        case 'combat': return 'text-red-300';
        case 'magic': return 'text-blue-300';
        case 'loot': return 'text-green-300';
        default: return 'text-gray-300';
    }
  };

  return (
    <div className="bg-black/40 border-t border-b border-gray-700 h-32 overflow-y-auto relative no-scrollbar">
       <div className="sticky top-0 bg-gray-900/80 backdrop-blur px-2 py-1 text-[10px] uppercase font-bold text-gray-500 z-10 border-b border-gray-800">
          World Events
       </div>
       <div className="p-2 space-y-1">
          {logs.length === 0 && <div className="text-gray-600 text-xs italic">The world is quiet...</div>}
          {logs.map((log) => (
             <div key={log.id} className="text-xs font-mono">
                <span className="text-gray-500">[{new Date(log.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit', second:'2-digit'})}]</span>{' '}
                <span className={getLogColor(log.type)}>{log.message}</span>
             </div>
          ))}
          <div ref={endRef} />
       </div>
    </div>
  );
};
