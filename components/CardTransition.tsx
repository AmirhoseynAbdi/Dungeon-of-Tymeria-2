
import React, { useEffect } from 'react';
import { motion, useMotionValue, useTransform, useAnimation } from 'framer-motion';
import { Agent, GameEvent, WorldNode, EventOption } from '../types';
import { assetService } from '../services/assetService';
import { SwipeFeedback } from './SwipeFeedback';
import { BackgroundLayers } from './BackgroundLayers';

interface CardTransitionProps {
  event: GameEvent;
  agent: Agent;
  location: WorldNode;
  mode: 'swipe' | 'button' | 'hunter';
  onAction: (option: EventOption) => void;
}

const MotionDiv = motion.div as any;

export const CardTransition: React.FC<CardTransitionProps> = ({ event, agent, location, mode, onAction }) => {
  const controls = useAnimation();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotate = useTransform(x, [-200, 200], [-8, 8]);

  useEffect(() => {
      // Reset position on new event
      x.set(0);
      y.set(0);
      controls.start({ x: 0, y: 0, opacity: 1, scale: 1 });
  }, [event, controls, x, y]);

  // Keyboard Listeners for Hunter Mode
  useEffect(() => {
    if (mode !== 'hunter') return;

    const handleKeyDown = (e: KeyboardEvent) => {
        const k = e.key.toLowerCase();
        // Options Mapping: 0:Right, 1:Left, 2:Down, 3:Up
        if (event.options[3] && (k === 'w' || k === 'arrowup')) handleHunterAction(event.options[3]);
        else if (event.options[1] && (k === 'a' || k === 'arrowleft')) handleHunterAction(event.options[1]);
        else if (event.options[2] && (k === 's' || k === 'arrowdown')) handleHunterAction(event.options[2]);
        else if (event.options[0] && (k === 'd' || k === 'arrowright')) handleHunterAction(event.options[0]);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [event, mode]);

  const handleHunterAction = async (option: EventOption) => {
      await controls.start({ scale: 0.95, transition: { duration: 0.1 } });
      onAction(option);
  };

  const handleDragEnd = async (e: any, info: any) => {
    const threshold = 100;
    const velocityThreshold = 500;
    
    const { x: offX, y: offY } = info.offset;
    const { x: velX, y: velY } = info.velocity;
    
    const absX = Math.abs(offX);
    const absY = Math.abs(offY);

    let selectedOption: EventOption | undefined;
    let direction: 'left' | 'right' | 'up' | 'down' | null = null;

    const isHorizontalSwipe = absX > absY;
    const passedThresholdX = absX > threshold || Math.abs(velX) > velocityThreshold;
    const passedThresholdY = absY > threshold || Math.abs(velY) > velocityThreshold;

    if (isHorizontalSwipe && passedThresholdX) {
        if (offX > 0) { direction = 'right'; selectedOption = event.options[0]; }
        else { direction = 'left'; selectedOption = event.options[1]; }
    } else if (!isHorizontalSwipe && passedThresholdY) {
        if (offY > 0) { direction = 'down'; selectedOption = event.options[2]; }
        else { direction = 'up'; selectedOption = event.options[3]; }
    }

    if (selectedOption && direction) {
        let targetX = 0; 
        let targetY = 0;
        if (direction === 'right') targetX = 500;
        if (direction === 'left') targetX = -500;
        if (direction === 'up') targetY = -500;
        if (direction === 'down') targetY = 500;

        await controls.start({ 
            x: targetX, 
            y: targetY, 
            opacity: 0,
            transition: { duration: 0.2 } 
        });
        onAction(selectedOption);
    } else {
        controls.start({ x: 0, y: 0, transition: { type: 'spring', stiffness: 500, damping: 30 } });
    }
  };

  const optRight = event.options[0];
  const optLeft = event.options[1];
  const optDown = event.options[2];
  const optUp = event.options[3];

  const getOptionColorClass = (opt?: EventOption) => {
      const type = opt?.action.type;
      switch(type) {
          case 'COMBAT_START': return 'text-red-100 border-red-500 bg-red-900/90';
          case 'TRADE_START': return 'text-yellow-100 border-yellow-500 bg-yellow-900/90';
          case 'SIEGE_START': return 'text-orange-100 border-orange-500 bg-orange-900/90';
          case 'CHECK_STAT': return 'text-blue-100 border-blue-400 bg-blue-900/90';
          default: return 'text-gray-100 border-gray-500 bg-gray-800/90';
      }
  };

  return (
    <div className={`relative w-full max-w-md aspect-[3/4] flex flex-col justify-center pointer-events-none ${mode === 'hunter' ? 'mb-20' : ''}`}>
        
        {/* HUNTER MODE UI (Edges) */}
        {mode === 'hunter' && (
            <div className="absolute inset-0 pointer-events-none z-50">
                {optUp && (
                    <div className="absolute top-6 left-1/2 -translate-x-1/2">
                        <span className={`flex items-center gap-2 px-4 py-1.5 rounded-full border-2 shadow-xl backdrop-blur-md font-bold text-xs uppercase tracking-widest ${getOptionColorClass(optUp)}`}>
                            <span className="bg-white/20 w-5 h-5 flex items-center justify-center rounded-full text-[9px]">W</span>
                            {optUp.label}
                        </span>
                    </div>
                )}
                {optLeft && (
                    <div className="absolute left-2 top-1/2 -translate-y-1/2">
                         <span className={`flex flex-col items-center gap-2 py-4 px-1.5 rounded-full border-2 shadow-xl backdrop-blur-md font-bold text-xs uppercase tracking-widest ${getOptionColorClass(optLeft)}`}>
                            <span className="bg-white/20 w-5 h-5 flex items-center justify-center rounded-full text-[9px]">A</span>
                            <span className="[writing-mode:vertical-lr] rotate-180">{optLeft.label}</span>
                        </span>
                    </div>
                )}
                {optRight && (
                    <div className="absolute right-2 top-1/2 -translate-y-1/2">
                         <span className={`flex flex-col items-center gap-2 py-4 px-1.5 rounded-full border-2 shadow-xl backdrop-blur-md font-bold text-xs uppercase tracking-widest ${getOptionColorClass(optRight)}`}>
                            <span className="bg-white/20 w-5 h-5 flex items-center justify-center rounded-full text-[9px]">D</span>
                            <span className="[writing-mode:vertical-lr]">{optRight.label}</span>
                        </span>
                    </div>
                )}
            </div>
        )}

        {/* THE CARD */}
        <MotionDiv 
           animate={controls}
           style={{ x, y, rotate }}
           drag={mode === 'swipe'}
           dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }} 
           dragElastic={0.7}
           onDragEnd={handleDragEnd}
           className={`
             relative w-full h-full bg-stone-900 rounded-xl shadow-[0_0_50px_rgba(0,0,0,0.8)] border border-stone-700 overflow-hidden flex flex-col select-none pointer-events-auto
             ${mode === 'swipe' ? 'cursor-grab active:cursor-grabbing' : ''}
           `}
           transformTemplate={({ x, y, rotate }: any) => `translate3d(${x}, ${y}, 0) rotate(${rotate})`}
        >
            {/* 1. Background Image */}
            <div className="absolute inset-0 z-0 pointer-events-none">
              <img 
                src={assetService.getBackgroundUrl(location.backgroundImage)} 
                alt="Location" 
                className="w-full h-full object-cover opacity-60" 
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent"></div>
            </div>

            {/* 2. Color Overlays (BackgroundLayers) */}
            {mode === 'swipe' && <BackgroundLayers x={x} y={y} />}

            {/* 3. Character Image */}
            <div className="absolute inset-0 z-10 pointer-events-none overflow-hidden">
              <img 
                src={assetService.getAvatarUrl(agent.icon)} 
                alt={agent.name} 
                className="absolute bottom-0 left-1/2 transform -translate-x-1/2 h-[80%] w-auto max-w-[95%] object-contain drop-shadow-2xl"
              />
            </div>

            {/* 4. Swipe Feedback (Labels) */}
            {mode === 'swipe' && <SwipeFeedback x={x} y={y} event={event} />}

            {/* 5. Content Layer */}
            <div className="absolute inset-0 z-30 flex flex-col justify-between p-6 pointer-events-none">
              
              {/* Header Info */}
              <div className="text-center">
                <div className="inline-block px-3 py-1 bg-black/80 rounded-full border border-stone-600 mb-2 shadow-sm backdrop-blur-sm">
                    <span className="text-xs text-rpg-gold font-bold tracking-widest uppercase">{location.name}</span>
                </div>
                <h2 className="text-3xl font-serif text-white font-bold drop-shadow-md tracking-wide">{agent.name}</h2>
                <p className="text-sm text-stone-300 italic drop-shadow">{agent.role} • Lvl {agent.level}</p>
              </div>
              
              {/* Bottom Actions Area */}
              <div className="w-full">
                {/* Description Box */}
                <div className="bg-black/80 p-4 rounded-lg border border-stone-700 shadow-xl mb-3 backdrop-blur-md">
                  <p className="text-center text-stone-300 font-serif leading-relaxed text-sm">
                      "{event.description}"
                  </p>
                </div>

                {/* HUNTER MODE: Down Option (Rendered here in flow) */}
                {mode === 'hunter' && optDown && (
                    <div className="flex justify-center mb-2 pointer-events-auto">
                         <span className={`flex items-center gap-2 px-4 py-1.5 rounded-full border-2 shadow-xl backdrop-blur-md font-bold text-xs uppercase tracking-widest ${getOptionColorClass(optDown)}`}>
                            <span className="bg-white/20 w-5 h-5 flex items-center justify-center rounded-full text-[9px]">S</span>
                            {optDown.label}
                        </span>
                    </div>
                )}

                {/* BUTTON MODE SPECIFIC */}
                {mode === 'button' && (
                  <div className="grid grid-cols-1 gap-2 pointer-events-auto max-h-[200px] overflow-y-auto no-scrollbar">
                    {event.options.map((option) => (
                      <button
                        key={option.id}
                        onClick={() => onAction(option)}
                        className={`
                          w-full py-3 px-4 rounded font-bold uppercase tracking-widest transition-all duration-200 border transform active:scale-95 text-xs
                          ${option.action.type === 'COMBAT_START' 
                            ? 'bg-red-900/80 border-red-600 text-red-100 hover:bg-red-700' 
                            : option.action.type === 'TRADE_START'
                            ? 'bg-rpg-gold/90 border-yellow-500 text-black hover:bg-white'
                            : option.action.type === 'CHECK_STAT'
                            ? 'bg-blue-900/80 border-blue-500 text-blue-100 hover:bg-blue-700'
                            : 'bg-stone-800/80 border-stone-600 text-stone-300 hover:bg-stone-700'}
                        `}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
        </MotionDiv>

        {/* HUNTER MODE: WASD CONTROLS (External) */}
        {mode === 'hunter' && (
            <div className="absolute -bottom-28 left-0 right-0 flex justify-center pointer-events-auto z-50">
                <div className="grid grid-cols-3 gap-2">
                    <div></div>
                    <button 
                        disabled={!optUp}
                        onClick={() => optUp && handleHunterAction(optUp)}
                        className={`w-14 h-14 rounded-lg border-b-4 active:border-b-0 active:mt-1 transition-all flex items-center justify-center ${optUp ? getOptionColorClass(optUp) : 'bg-stone-800 border-stone-900 opacity-20'}`}
                    >
                        <span className="text-xl font-bold">W</span>
                    </button>
                    <div></div>

                    <button 
                        disabled={!optLeft}
                        onClick={() => optLeft && handleHunterAction(optLeft)}
                        className={`w-14 h-14 rounded-lg border-b-4 active:border-b-0 active:mt-1 transition-all flex items-center justify-center ${optLeft ? getOptionColorClass(optLeft) : 'bg-stone-800 border-stone-900 opacity-20'}`}
                    >
                        <span className="text-xl font-bold">A</span>
                    </button>
                    <button 
                        disabled={!optDown}
                        onClick={() => optDown && handleHunterAction(optDown)}
                        className={`w-14 h-14 rounded-lg border-b-4 active:border-b-0 active:mt-1 transition-all flex items-center justify-center ${optDown ? getOptionColorClass(optDown) : 'bg-stone-800 border-stone-900 opacity-20'}`}
                    >
                        <span className="text-xl font-bold">S</span>
                    </button>
                    <button 
                        disabled={!optRight}
                        onClick={() => optRight && handleHunterAction(optRight)}
                        className={`w-14 h-14 rounded-lg border-b-4 active:border-b-0 active:mt-1 transition-all flex items-center justify-center ${optRight ? getOptionColorClass(optRight) : 'bg-stone-800 border-stone-900 opacity-20'}`}
                    >
                        <span className="text-xl font-bold">D</span>
                    </button>
                </div>
            </div>
        )}
    </div>
  );
};
