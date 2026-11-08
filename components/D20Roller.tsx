
import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { audioService } from '../services/audioService';

interface DiceRollerProps {
  attribute?: string;
  modifier?: number;
  dc?: number;
  onComplete?: (roll: number, total: number) => void;
}

export const D20Roller: React.FC<DiceRollerProps> = ({ 
  attribute = 'STR', 
  modifier = 0, 
  dc = 10, 
  onComplete 
}) => {
  const [isRolling, setIsRolling] = useState(true);
  const [displayNumber, setDisplayNumber] = useState(1);
  const [result, setResult] = useState<{ roll: number, total: number } | null>(null);

  // --- Geometry Constants ---
  const sideLength = 120; // Increased size for better visibility
  const height = sideLength * 0.866; // Height of equilateral triangle (sqrt(3)/2 * side)
  // Distance from center to face (Inradius)
  const radius = sideLength * 0.75576; 
  
  // Angles for Icosahedron
  // Top/Bottom Cap inclination from horizontal plane
  const capAngle = 52.62; 
  // Middle ring inclination
  const ringAngle = 10.81;

  useEffect(() => {
    if (!isRolling) return;

    audioService.playUiSound('click');
    let interval: ReturnType<typeof setTimeout>;
    const duration = 1000; 
    const startTime = Date.now();

    const tick = () => {
      const elapsed = Date.now() - startTime;
      if (elapsed > duration) {
        const finalRoll = Math.floor(Math.random() * 20) + 1;
        const total = finalRoll + modifier;
        setResult({ roll: finalRoll, total });
        setIsRolling(false);
        setDisplayNumber(finalRoll);
        if (onComplete) setTimeout(() => onComplete(finalRoll, total), 2500);
      } else {
        setDisplayNumber(Math.floor(Math.random() * 20) + 1);
        interval = setTimeout(tick, 50 + (elapsed / duration) * 200);
      }
    };
    tick();
    return () => clearTimeout(interval);
  }, [modifier, onComplete, isRolling, dc]);

  const isSuccess = result ? result.total >= dc : false;

  const faces = useMemo(() => {
    const f = [];
    
    // --- Band 1: Top Cap (Faces 1-5) ---
    // Point UP. 
    for (let i = 0; i < 5; i++) {
      f.push({ 
        id: i, 
        y: i * 72, 
        x: capAngle, 
        z: 0, 
        isResult: i === 0, // We land on Face 0
        inverted: false
      });
    }
    
    // --- Band 2: Upper Middle (Faces 6-10) ---
    // Point DOWN. Attached to Band 1 bases.
    // MUST have same Y rotation as Band 1 to share the horizontal edge.
    for (let i = 0; i < 5; i++) {
      f.push({ 
        id: i + 5, 
        y: i * 72, 
        x: ringAngle, 
        z: 180, // Flipped to point down
        isResult: false,
        inverted: true
      });
    }

    // --- Band 3: Lower Middle (Faces 11-15) ---
    // Point UP. Interlocked with Band 2.
    // Offset by 36 degrees Y.
    for (let i = 0; i < 5; i++) {
      f.push({ 
        id: i + 10, 
        y: i * 72 + 36, 
        x: -ringAngle, // Tilt down
        z: 0,
        isResult: false,
        inverted: false
      });
    }

    // --- Band 4: Bottom Cap (Faces 16-20) ---
    // Point DOWN. Attached to Band 3 bases.
    // Must match Y rotation of Band 3.
    for (let i = 0; i < 5; i++) {
      f.push({ 
        id: i + 15, 
        y: i * 72 + 36, 
        x: -capAngle, 
        z: 180,
        isResult: false,
        inverted: true
      });
    }

    return f;
  }, []);

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 perspective-[1000px] font-sans">
      <motion.div 
        {...{
          initial:{ opacity: 0, scale: 0.8 },
          animate:{ opacity: 1, scale: 1 },
          exit:{ opacity: 0, scale: 0.8 }
        }}
        className="bg-stone-900/90 border-2 border-stone-600 rounded-2xl p-6 md:p-12 max-w-sm w-full text-center shadow-2xl backdrop-blur-lg relative overflow-hidden"
      >
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-stone-500 to-transparent opacity-50"></div>

        <h2 className="text-3xl font-serif text-stone-200 mb-2 tracking-wider">
          {attribute} Check
        </h2>
        <div className="text-stone-400 text-sm mb-12 uppercase tracking-[0.2em] flex justify-center items-center gap-2">
          <span>DC</span>
          <span className="bg-stone-800 px-2 py-0.5 rounded text-white font-bold border border-stone-600">{dc}</span>
        </div>

        {/* 3D Scene Container */}
        <div className="relative w-[120px] h-[120px] mx-auto mb-16 perspective-[1000px]">
          <motion.div
            className="w-full h-full relative preserve-3d"
            style={{ transformStyle: 'preserve-3d' }}
            {...{
              animate: isRolling ? {
                rotateX: [0, 360, 720, 1080],
                rotateY: [0, 480, 960, 1440],
                rotateZ: [0, 180, 360],
              } : {
                  // To land on Face 0 (y:0, x:52.62, z:0), we rotate the container opposite
                  rotateX: -capAngle,
                  rotateY: 0,
                  rotateZ: 0,
              },
              transition: isRolling 
                  ? { duration: 2, ease: 'linear', repeat: Infinity } 
                  : { type: 'spring', damping: 15, stiffness: 60, mass: 1 }
            }}
          >
            {faces.map((face, index) => {
               const showResult = face.isResult;
               // Static number assignment (pseudo-random looking)
               // Ensure 1 and 20 are opposite (classic die layout) roughly respected by random scatter here
               const staticNum = ((index * 7) % 20) + 1;
               const displayVal = showResult ? displayNumber : staticNum; 

               return (
                <div
                    key={face.id}
                    className="absolute top-0 left-0 flex items-center justify-center backface-hidden"
                    style={{
                        width: `${sideLength}px`,
                        height: `${height}px`,
                        // CRITICAL: Centroid of triangle is at 2/3 of height from top (since tip is top)
                        // This ensures rotations happen around the geometric center, closing gaps.
                        transformOrigin: '50% 66.666%', 
                        transform: `
                            rotateY(${face.y}deg) 
                            rotateX(${face.x}deg) 
                            translateZ(${radius}px) 
                            rotateZ(${face.z}deg)
                            scale(1.02) 
                        `,
                        // Use clip-path for shape
                        clipPath: 'polygon(50% 0%, 0% 100%, 100% 100%)',
                        background: !isRolling && isSuccess && showResult
                            ? 'linear-gradient(180deg, #166534, #22c55e)' 
                            : !isRolling && !isSuccess && showResult
                                ? 'linear-gradient(180deg, #991b1b, #ef4444)' 
                                : 'linear-gradient(135deg, #292524, #57534e)',
                    }}
                >
                    {/* Inner content wrapper */}
                    <div 
                        className="w-full h-full relative flex justify-center"
                        style={{
                            // Counter-rotate text for inverted (tip down) faces so numbers look upright
                            transform: face.inverted ? 'rotate(180deg) translateY(-20%)' : 'translateY(10%)'
                        }}
                    >
                         <div className="absolute inset-0 border-b-[6px] border-black/10" />
                        
                        <span 
                            className={`mt-[35%] font-serif font-bold select-none
                                ${showResult ? 'text-4xl text-white drop-shadow-md' : 'text-xl text-stone-300 opacity-60'}
                            `}
                        >
                            {displayVal}
                        </span>
                    </div>
                </div>
               );
            })}
          </motion.div>
        </div>

        {/* Results Area */}
        <div className="h-20 flex flex-col justify-center items-center gap-2">
          <AnimatePresence>
          {!isRolling && result && (
            <>
                <motion.div
                {...{initial:{ opacity: 0, y: 10 }, animate:{ opacity: 1, y: 0 }}}
                className="flex items-center gap-3 text-lg font-mono text-stone-400"
                >
                <span>{result.roll}</span>
                <span className="text-xs">+</span>
                <span>{modifier}</span>
                <span className="text-xs">=</span>
                <span className={`text-2xl font-bold ${isSuccess ? 'text-green-400' : 'text-red-400'}`}>
                    {result.total}
                </span>
                </motion.div>
                
                <motion.div 
                    {...{initial:{ opacity: 0, scale: 0.5 }, animate:{ opacity: 1, scale: 1 }}}
                    className={`text-sm font-bold tracking-widest uppercase ${isSuccess ? 'text-green-500' : 'text-red-500'}`}
                >
                    {isSuccess ? "Success" : "Failed"}
                </motion.div>
            </>
          )}
          </AnimatePresence>
        </div>

      </motion.div>
    </div>
  );
};
