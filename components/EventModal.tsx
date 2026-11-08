
import React, { useEffect, useState } from 'react';
import { Agent, GameEvent, WorldNode, EventOption } from '../types';
import { audioService } from '../services/audioService';
import { CardTransition } from './CardTransition';

interface EventModalProps {
  event: GameEvent | null;
  agents: Record<string, Agent>;
  nodes: Record<string, WorldNode>;
  onAction: (option: EventOption, event: GameEvent) => void;
  mode: 'swipe' | 'button' | 'hunter';
}

export const EventModal: React.FC<EventModalProps> = ({ event, agents, nodes, onAction, mode }) => {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (event) {
      setIsVisible(true);
      audioService.playUiSound('click');
    } else {
      setIsVisible(false);
    }
  }, [event]);

  if (!event || !isVisible) return null;

  const targetAgent = agents[event.targetAgentId];
  const location = nodes[event.locationId];

  if (!targetAgent || !location) return null;

  const handleAction = (option: EventOption) => {
    const type = option.action.type;
    if (type === 'COMBAT_START' || type === 'SIEGE_START') audioService.playUiSound('error'); 
    else if (type === 'TRADE_START') audioService.playUiSound('click');
    else audioService.playUiSound('reset');
    
    onAction(option, event);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/95 backdrop-blur-sm overflow-hidden animate-in fade-in duration-200">
        <CardTransition 
            event={event} 
            agent={targetAgent} 
            location={location} 
            mode={mode} 
            onAction={handleAction} 
        />
    </div>
  );
};
