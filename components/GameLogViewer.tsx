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
      case 'system':
        return 'text-[#d9b664]';
      case 'error':
        return 'text-rose-400';
      case 'combat':
        return 'text-rose-300';
      case 'magic':
        return 'text-sky-300';
      case 'loot':
        return 'text-emerald-300';
      default:
        return 'text-stone-300';
    }
  };

  return (
    <div className="h-full overflow-y-auto no-scrollbar bg-[#0b0d0e]">
      <div className="p-3 space-y-1.5">
        {logs.length === 0 && (
          <div className="text-stone-500 text-xs">The world is quiet...</div>
        )}
        {logs.map((log) => (
          <div key={log.id} className="text-xs leading-relaxed">
            <span className="font-mono text-[10px] text-stone-500 mr-1.5 tabular-nums">
              {new Date(log.timestamp).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
            <span className={getLogColor(log.type)}>{log.message}</span>
          </div>
        ))}
        <div ref={endRef} />
      </div>
    </div>
  );
};
