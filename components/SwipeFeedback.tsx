
import React, { useState } from 'react';
import { useMotionValueEvent, motion } from 'framer-motion';
import { GameEvent, EventOption } from '../types';
import { CornerUpLeft, CornerUpRight, ArrowUp, ArrowDown } from 'lucide-react';

interface SwipeFeedbackProps {
    x: any;
    y: any;
    event: GameEvent;
}

const MotionDiv = motion.div as any;

export const SwipeFeedback: React.FC<SwipeFeedbackProps> = ({ x, y, event }) => {
    const [direction, setDirection] = useState<'LEFT' | 'RIGHT' | 'UP' | 'DOWN' | null>(null);

    useMotionValueEvent(x, "change", (latestX) => {
        const latestY = y.get();
        updateDirection(latestX as number, latestY);
    });

    useMotionValueEvent(y, "change", (latestY) => {
        const latestX = x.get();
        updateDirection(latestX, latestY as number);
    });

    const updateDirection = (currentX: number, currentY: number) => {
        const absX = Math.abs(currentX);
        const absY = Math.abs(currentY);
        const threshold = 20;

        if (Math.max(absX, absY) < threshold) {
            if (direction !== null) setDirection(null);
            return;
        }

        let newDir: 'LEFT' | 'RIGHT' | 'UP' | 'DOWN' | null = null;

        // Options: 0:Right, 1:Left, 2:Down, 3:Up
        const optRight = event.options[0];
        const optLeft = event.options[1];
        const optDown = event.options[2];
        const optUp = event.options[3];

        if (absX > absY) {
            // Horizontal
            if (currentX > 0 && optRight) newDir = 'RIGHT';
            else if (currentX < 0 && optLeft) newDir = 'LEFT';
        } else {
            // Vertical
            if (currentY > 0 && optDown) newDir = 'DOWN';
            else if (currentY < 0 && optUp) newDir = 'UP';
        }

        if (newDir !== direction) {
            setDirection(newDir);
        }
    };

    if (!direction) return null;

    let text = "";
    let icon = null;
    let colorClass = "";

    // Options: 0:Right, 1:Left, 2:Down, 3:Up
    let option: EventOption | undefined;

    switch (direction) {
        case 'LEFT':
            option = event.options[1];
            icon = <CornerUpLeft size={18} />;
            colorClass = "bg-red-100 text-red-900 border-red-300";
            break;
        case 'RIGHT':
            option = event.options[0];
            icon = <CornerUpRight size={18} />;
            colorClass = "bg-green-100 text-green-900 border-green-300";
            break;
        case 'UP':
            option = event.options[3];
            icon = <ArrowUp size={18} />;
            colorClass = "bg-blue-100 text-blue-900 border-blue-300";
            break;
        case 'DOWN':
            option = event.options[2];
            icon = <ArrowDown size={18} />;
            colorClass = "bg-purple-100 text-purple-900 border-purple-300";
            break;
    }

    if (!option) return null;
    text = option.label;

    return (
        <div className="absolute inset-0 z-50 flex items-center justify-center pointer-events-none">
            <MotionDiv 
                initial={{ opacity: 0, scale: 0.5, y: 20 }} 
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.5 }}
                key={direction} 
                className={`px-6 py-3 rounded-full font-bold text-lg uppercase tracking-wider shadow-2xl flex items-center gap-3 border-2 ${colorClass}`}
            >
                {icon} {text}
            </MotionDiv>
        </div>
    );
};
