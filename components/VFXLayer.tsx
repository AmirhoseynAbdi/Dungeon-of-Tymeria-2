
import React, { useEffect, useState } from 'react';
import { VFXType } from '../types';
import { Skull, MicOff, EyeOff, XOctagon } from 'lucide-react';

interface VFXLayerProps {
  effect: VFXType;
  hpPercentage: number; // 0 to 100
  onEffectComplete: () => void;
}

export const VFXLayer: React.FC<VFXLayerProps> = ({ effect, hpPercentage, onEffectComplete }) => {
  const [activeAnim, setActiveAnim] = useState<VFXType>(null);

  useEffect(() => {
    if (effect) {
      setActiveAnim(effect);
      const duration = 1000; // Fixed duration to sync with GameContext delay
      const timer = setTimeout(() => {
        setActiveAnim(null);
        onEffectComplete();
      }, duration);
      return () => clearTimeout(timer);
    }
  }, [effect, onEffectComplete]);

  // --- PARTICLES HELPER ---
  const Particles = ({ count, color, type = 'rise' }: { count: number, color: string, type?: 'rise' | 'fall' | 'explode' | 'converge' }) => (
      <>
        {Array.from({ length: count }).map((_, i) => {
            const left = Math.random() * 100 + '%';
            const size = Math.random() * 8 + 4 + 'px';
            const delay = Math.random() * 0.5 + 's';
            const dur = Math.random() * 1 + 0.5 + 's';
            
            let animClass = 'animate-float-up';
            let style: any = { left, width: size, height: size, animationDelay: delay, animationDuration: dur };

            if (type === 'fall') {
                style = { ...style, top: Math.random() * 50 + '%', animationName: 'fall' }; 
                animClass = 'animate-bounce'; 
            }
            if (type === 'explode') {
                // Fix for transform conflict: Use Top/Left for positioning instead of translate so scale transform works
                const angle = Math.random() * Math.PI * 2;
                const dist = Math.random() * 150;
                const tx = Math.cos(angle) * dist;
                const ty = Math.sin(angle) * dist;
                
                style = { 
                    left: `calc(50% + ${tx}px)`, 
                    top: `calc(50% + ${ty}px)`,
                    opacity: 0,
                    animationDuration: '0.6s',
                    animationDelay: i * 0.02 + 's'
                };
                // Use a simple fade out scale animation instead of shockwave which adds borders
                animClass = 'animate-[ping_0.6s_ease-out_forwards]'; 
            }
            if (type === 'converge') {
                style = {
                    left: Math.random() * 100 + '%',
                    top: Math.random() * 100 + '%',
                };
                animClass = 'animate-pulse';
            }

            return (
                <div 
                    key={i} 
                    className={`absolute rounded-full ${color} ${animClass} opacity-70`}
                    style={style}
                />
            );
        })}
      </>
  );

  // --- WEAPON SPECIFIC ---

  const BloodSplash = () => {
      return (
        <div className="absolute inset-0 pointer-events-none flex items-end justify-center overflow-hidden z-[210]">
            <style>
                {`
                @keyframes blood-surge {
                    0% { transform: translateY(100%) scaleX(0.8); opacity: 0.6; }
                    20% { transform: translateY(0%) scaleX(1.1); opacity: 1; }
                    40% { transform: translateY(-5%) scaleX(1); }
                    100% { transform: translateY(0%) scale(1.05); opacity: 0; }
                }
                `}
            </style>
            
            {/* Screen Tint Impact */}
            <div className="absolute inset-0 bg-red-900/30 mix-blend-multiply animate-[flash_0.3s_ease-out_forwards]"></div>

            {/* Main Splash Image - No Particles, No Alt Text Artifacts */}
            <img 
                src="/assets/blood1.png" 
                alt=""
                className="w-full max-w-2xl object-contain origin-bottom animate-[blood-surge_1.2s_cubic-bezier(0.1,0.6,0.2,1)_forwards]"
                style={{ 
                    filter: 'drop-shadow(0 0 15px rgba(100,0,0,0.6))',
                    marginBottom: '-5%' 
                }}
            />
        </div>
      );
  };

  const BowShot = () => (
      <div className="absolute inset-0 pointer-events-none flex items-center justify-center overflow-hidden">
          {/* Arrow */}
          <div className="w-[100vw] h-1 bg-stone-300 shadow-[0_0_10px_white] absolute top-1/2 left-[-100vw] animate-[slideRight_0.3s_ease-out_forwards]" 
               style={{ animationFillMode: 'forwards' }}>
             <div className="absolute right-0 top-1/2 -translate-y-1/2 w-4 h-4 border-t-2 border-r-2 border-stone-300 rotate-45 transform"></div>
          </div>
          <div className="absolute w-[50px] h-[50px] border-4 border-white/50 rounded-full top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 animate-[shockwave_0.3s_ease-out_forwards] delay-200"></div>
      </div>
  );

  const DaggerSlash = () => (
      <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
          <div className="absolute w-[60%] h-1 bg-stone-200 rotate-45 shadow-[0_0_15px_white] animate-[flash_0.1s_ease-out_forwards] translate-x-10 -translate-y-10"></div>
          <div className="absolute w-[60%] h-1 bg-stone-200 -rotate-45 shadow-[0_0_15px_white] animate-[flash_0.1s_ease-out_forwards] -translate-x-10 translate-y-10 delay-75"></div>
      </div>
  );

  const GreatswordSwing = () => (
      <div className="absolute inset-0 pointer-events-none flex items-center justify-center overflow-hidden">
          <div className="w-[200%] h-[200%] border-t-[60px] border-white/90 rounded-[100%] shadow-[0_0_40px_white] absolute top-[20%] animate-[spin_0.6s_ease-out]"></div>
          <div className="absolute inset-0 bg-white/10 mix-blend-overlay animate-[flash_0.4s_ease-out]"></div>
      </div>
  );

  const HammerSmash = () => (
      <div className="absolute inset-0 pointer-events-none flex items-center justify-center animate-shake">
          <div className="w-[300px] h-[300px] bg-stone-500/40 rounded-full animate-[shockwave_0.5s_ease-out_forwards] border-[40px] border-stone-300 blur-sm"></div>
          {/* Cracks */}
          <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-1 h-[80%] bg-black/60 rotate-45 animate-[flash_0.2s_ease-out]"></div>
              <div className="w-[80%] h-1 bg-black/60 -rotate-12 animate-[flash_0.2s_ease-out]"></div>
          </div>
      </div>
  );

  // --- PHYSICAL ---
  
  const Slash = () => (
     <div className="absolute inset-0 flex items-center justify-center pointer-events-none overflow-hidden">
         <div className="w-[150%] h-4 bg-white shadow-[0_0_20px_rgba(255,255,255,0.8)] -rotate-45 animate-[shockwave_0.2s_ease-out_forwards] origin-center translate-x-[-20%]"></div>
     </div>
  );

  const Pierce = () => (
     <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
         <div className="w-[200%] h-[2px] bg-white shadow-[0_0_30px_white] animate-[flash_0.2s_ease-out_forwards] origin-center scale-x-0 animate-[scaleX_0.2s_ease-out_forwards]"></div>
         <div className="absolute w-[50px] h-[50px] bg-white rounded-full blur-xl animate-ping"></div>
     </div>
  );

  const Blunt = () => (
     <div className="absolute inset-0 flex items-center justify-center pointer-events-none animate-shake">
         <div className="w-[250px] h-[250px] border-[30px] border-stone-400 rounded-full opacity-0 animate-[shockwave_0.4s_ease-out_forwards]"></div>
     </div>
  );

  // --- ELEMENTAL ---

  const Fire = () => (
    <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-orange-600/60 to-transparent animate-pulse"></div>
        <Particles count={30} color="bg-orange-400" type="rise" />
        <div className="absolute inset-0 bg-orange-500/10 mix-blend-overlay"></div>
    </div>
  );

  const Meteor = () => (
    <div className="absolute inset-0 pointer-events-none overflow-hidden flex items-center justify-center">
        {/* Sky darkening */}
        <div className="absolute inset-0 bg-red-950/40 mix-blend-multiply animate-[flash_1s_ease-out_forwards]"></div>
        
        {/* The Meteor */}
        <div 
            className="absolute w-40 h-40 bg-gradient-to-br from-yellow-100 via-orange-500 to-transparent rounded-full blur-sm shadow-[0_0_100px_orange]"
            style={{ 
                top: '-20%', 
                right: '-20%',
                animation: 'meteor-fall 0.6s cubic-bezier(0.25, 1, 0.5, 1) forwards'
            }}
        ></div>
        <style>{`
            @keyframes meteor-fall {
                0% { transform: translate(0, 0) scale(1); opacity: 1; }
                80% { transform: translate(-50vw, 50vh) scale(1.5); opacity: 1; }
                100% { transform: translate(-60vw, 60vh) scale(2); opacity: 0; }
            }
        `}</style>

        {/* Impact Flash (Delayed) */}
        <div className="absolute inset-0 bg-orange-500/50 mix-blend-screen animate-[flash_0.3s_ease-out_0.5s_forwards] opacity-0"></div>
        <div className="absolute inset-0 border-[50px] border-orange-500 rounded-full animate-[shockwave_0.5s_ease-out_0.5s_forwards] opacity-0"></div>
    </div>
  );

  const DivineFire = () => (
    <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
        <div className="w-[100px] h-[200vh] bg-yellow-100/50 blur-xl animate-[flash_0.8s_ease-out_forwards]"></div>
        <div className="absolute inset-0 bg-white/30 mix-blend-overlay animate-pulse"></div>
        <Particles count={20} color="bg-yellow-200" type="explode" />
    </div>
  );

  const Ice = () => (
    <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute inset-0 border-[40px] border-cyan-200/30 rounded-lg animate-[pulse_2s_infinite]"></div>
        <div className="absolute inset-0 bg-cyan-900/20 mix-blend-overlay"></div>
        {Array.from({length: 10}).map((_, i) => (
            <div key={i} className="absolute text-cyan-200 text-4xl animate-bounce" style={{ left: Math.random()*80+10+'%', top: Math.random()*80+10+'%', animationDelay: i*0.1+'s' }}>❄</div>
        ))}
    </div>
  );

  const Blizzard = () => (
    <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute inset-0 bg-blue-900/30 mix-blend-multiply animate-pulse"></div>
        {Array.from({length: 40}).map((_, i) => (
            <div key={i} className="absolute text-white text-2xl animate-spin" 
                 style={{ 
                     left: Math.random()*100+'%', 
                     top: -20+'px', 
                     animationName: 'fall-spin',
                     animationDuration: (Math.random()*1 + 0.5)+'s',
                     opacity: Math.random()
                 }}>
                 ❄
            </div>
        ))}
        <style>{`
            @keyframes fall-spin {
                0% { transform: translateY(0) rotate(0deg); }
                100% { transform: translateY(110vh) rotate(360deg); }
            }
        `}</style>
    </div>
  );

  const FrostRay = () => (
    <div className="absolute inset-0 pointer-events-none flex items-center justify-center overflow-hidden">
        <div className="absolute w-[200vw] h-10 bg-cyan-200 shadow-[0_0_40px_cyan] rotate-[-45deg] origin-center animate-[flash_0.3s_ease-out_forwards]"></div>
        <div className="absolute w-[200vw] h-4 bg-white rotate-[-45deg] origin-center animate-[flash_0.2s_ease-out_forwards]"></div>
        <div className="absolute inset-0 bg-cyan-500/10 mix-blend-screen animate-pulse"></div>
        <Particles count={30} color="bg-cyan-100" type="fall" />
    </div>
  );

  const Lightning = () => (
    <div className="absolute inset-0 pointer-events-none bg-white/20 animate-[flash_0.1s_ease-in-out_infinite]">
        <div className="absolute top-0 left-1/2 w-8 h-full bg-blue-100 blur-md skew-x-12 animate-[flash_0.1s_infinite]"></div>
        <div className="absolute top-0 left-1/2 w-2 h-full bg-white blur-sm skew-x-12 animate-[flash_0.1s_infinite]"></div>
    </div>
  );

  const ChainLightning = () => (
    <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute inset-0 bg-blue-900/30 mix-blend-overlay"></div>
        {/* Branching bolts */}
        <div className="absolute top-0 left-1/4 w-1 h-full bg-blue-200 rotate-12 blur-[1px] animate-[flash_0.2s_infinite]"></div>
        <div className="absolute top-0 right-1/4 w-1 h-full bg-blue-200 -rotate-12 blur-[1px] animate-[flash_0.25s_infinite]"></div>
        <div className="absolute top-1/2 left-0 w-full h-1 bg-white blur-[2px] rotate-45 animate-[flash_0.15s_infinite]"></div>
    </div>
  );

  const ShockwaveAOE = () => (
      <div className="absolute inset-0 pointer-events-none flex items-center justify-center overflow-hidden">
          <div className="w-[10px] h-[10px] bg-white/50 rounded-full animate-[shockwave_0.6s_ease-out_infinite] border-[20px] border-blue-400 blur-sm"></div>
          <div className="w-[10px] h-[10px] bg-white/50 rounded-full animate-[shockwave_0.6s_ease-out_0.2s_infinite] border-[20px] border-purple-400 blur-sm"></div>
      </div>
  );

  const Poison = () => (
    <div className="absolute inset-0 pointer-events-none overflow-hidden">
       <div className="absolute inset-0 bg-green-900/40 mix-blend-multiply animate-pulse"></div>
       {Array.from({length: 20}).map((_, i) => (
           <div key={i} className="absolute w-4 h-8 bg-green-500 rounded-full opacity-60 animate-[float-up_3s_infinite_reverse]" 
                style={{ left: Math.random()*100+'%', top: -20+'px', animationDuration: Math.random()+1+'s' }}></div>
       ))}
    </div>
  );

  const Acid = () => (
      <div className="absolute inset-0 pointer-events-none flex items-end justify-center">
          <div className="w-full h-20 bg-green-400 blur-xl opacity-50 animate-pulse"></div>
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-green-500/30 to-transparent animate-pulse"></div>
      </div>
  );

  // --- BIO / DARK ---

  const Blood = () => (
    <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute inset-0 bg-red-900/30 mix-blend-multiply"></div>
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-4 bg-red-600 rounded-full shadow-[0_0_100px_60px_rgba(220,38,38,0.8)] animate-[shockwave_0.5s_ease-out_forwards]"></div>
    </div>
  );

  const BloodLance = () => (
    <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
        <div className="h-[200vh] w-4 bg-red-700 shadow-[0_0_20px_red] rotate-45 animate-[flash_0.2s_ease-out_forwards]"></div>
        <div className="absolute w-20 h-20 bg-red-600 rounded-full blur-xl animate-ping"></div>
    </div>
  );

  const CrimsonPact = () => (
    <div className="absolute inset-0 pointer-events-none flex items-center justify-center overflow-hidden">
        <div className="w-[120%] h-[120%] border-[20px] border-red-900 rounded-full animate-[spin_4s_linear_infinite] opacity-60"></div>
        <div className="w-[90%] h-[90%] border-[5px] border-red-500 rounded-full animate-[spin_2s_linear_infinite_reverse] opacity-80"></div>
        <div className="absolute inset-0 bg-red-900/30 mix-blend-multiply animate-pulse"></div>
        <Particles count={30} color="bg-red-500" type="converge" />
        <div className="absolute text-red-500 text-6xl animate-bounce">🩸</div>
    </div>
  );

  const Dark = () => (
    <div className="absolute inset-0 pointer-events-none overflow-hidden flex items-center justify-center">
        <div className="w-[150%] h-[150%] bg-black/80 rounded-full animate-[shockwave_2s_ease-in_reverse] opacity-0"></div>
        <div className="absolute inset-0 bg-purple-900/20 mix-blend-multiply"></div>
        <Particles count={15} color="bg-purple-950" type="rise" />
    </div>
  );

  const Hex = () => (
      <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
          <div className="w-[80%] h-[80%] border-4 border-purple-500 rounded-full border-dashed animate-[spin_10s_linear_infinite] opacity-50"></div>
          <div className="absolute w-[60%] h-[60%] border-4 border-purple-800 rounded-full border-dashed animate-[spin_5s_linear_infinite_reverse] opacity-50"></div>
          <div className="text-6xl animate-pulse text-purple-400"><Skull size={100} /></div>
      </div>
  );

  const Bane = () => (
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute inset-0 bg-gray-900/50 mix-blend-multiply"></div>
          {Array.from({length: 10}).map((_, i) => (
              <div key={i} className="absolute text-4xl text-purple-900 animate-bounce" style={{ left: Math.random()*80+10+'%', top: Math.random()*50+'%', animationDelay: i*0.2+'s' }}>
                  ▼
              </div>
          ))}
      </div>
  );

  // --- BUFFS & UTILITY ---

  const Heal = () => (
    <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute inset-0 bg-green-400/10 mix-blend-overlay animate-pulse"></div>
        {Array.from({length: 15}).map((_, i) => (
            <div key={i} className="absolute text-green-300 font-bold text-xl animate-float-up" 
                 style={{ left: Math.random()*100+'%', bottom: 0, animationDelay: Math.random()+'s' }}>+</div>
        ))}
    </div>
  );

  const Buff = () => (
    <div className="absolute inset-0 pointer-events-none overflow-hidden flex items-end justify-center">
        <div className="w-full h-[150%] bg-gradient-to-t from-yellow-500/20 to-transparent animate-[riseFade_1s_ease-out_forwards]"></div>
        <Particles count={20} color="bg-yellow-300" type="rise" />
    </div>
  );

  const Strength = () => (
    <div className="absolute inset-0 pointer-events-none overflow-hidden flex items-end justify-center">
        <div className="absolute inset-0 bg-red-500/10 mix-blend-overlay"></div>
        {Array.from({length: 10}).map((_, i) => (
            <div key={i} className="absolute text-red-400 text-4xl font-black animate-float-up" style={{ left: Math.random()*100+'%', bottom: 0, animationDuration: '1s' }}>↑</div>
        ))}
    </div>
  );

  const Speed = () => (
    <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute inset-0 bg-cyan-400/5 mix-blend-overlay"></div>
        {Array.from({length: 5}).map((_, i) => (
            <div key={i} className="absolute h-2 w-full bg-white/30 blur-sm animate-[flash_0.5s_infinite]" style={{ top: Math.random()*100+'%', animationDelay: i*0.1+'s' }}></div>
        ))}
    </div>
  );

  const Clairvoyance = () => (
    <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
        <div className="w-10 h-10 border-2 border-blue-300 rounded-full animate-[shockwave_2s_ease-out_infinite]"></div>
        <div className="w-10 h-10 border-2 border-blue-300 rounded-full animate-[shockwave_2s_ease-out_infinite]" style={{animationDelay: '0.5s'}}></div>
        <div className="absolute text-blue-200 opacity-50">👁️</div>
    </div>
  );

  const Invisibility = () => (
    <div className="absolute inset-0 pointer-events-none backdrop-blur-sm transition-all duration-1000 animate-pulse bg-white/5">
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-white/10 to-transparent skew-y-12"></div>
    </div>
  );

  const Teleport = () => (
    <div className="absolute inset-0 pointer-events-none flex items-center justify-center overflow-hidden">
        <div className="absolute inset-0 bg-cyan-500/10 mix-blend-screen animate-[flash_0.3s_ease-out]"></div>
        <div className="absolute w-[2px] h-[200vh] bg-white shadow-[0_0_30px_cyan] animate-[scaleY_0.2s_ease-out_reverse]"></div>
        <Particles count={25} color="bg-cyan-200" type="converge" />
    </div>
  );

  // --- DEFENSE & CONTROL ---

  const ShieldAnim = () => (
    <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
        <div className="absolute w-[90%] h-[90%] border-4 border-yellow-400 rounded-full shadow-[0_0_30px_rgba(250,204,21,0.5)] animate-[shockwave_0.5s_ease-out_reverse]"></div>
        <div className="absolute inset-0 bg-yellow-500/10 rounded-full"></div>
    </div>
  );

  const MageArmor = () => (
    <div className="absolute inset-0 pointer-events-none flex items-center justify-center overflow-hidden">
        <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/hexellence.png')] opacity-20 animate-pulse"></div>
        <div className="absolute w-[95%] h-[95%] border-2 border-blue-500/50 rounded-xl shadow-[inset_0_0_50px_rgba(59,130,246,0.3)]"></div>
    </div>
  );

  const Entangle = () => (
    <div className="absolute inset-0 pointer-events-none">
        <div className="absolute bottom-0 left-0 w-32 h-32 border-r-8 border-t-8 border-green-700 rounded-tr-full bg-green-900/30 animate-[riseFade_0.5s_ease-out_forwards]"></div>
        <div className="absolute bottom-0 right-0 w-32 h-32 border-l-8 border-t-8 border-green-700 rounded-tl-full bg-green-900/30 animate-[riseFade_0.5s_ease-out_forwards]"></div>
    </div>
  );

  const Frenzy = () => (
    <div className="absolute inset-0 pointer-events-none overflow-hidden bg-red-500/10 mix-blend-overlay animate-shake">
        <div className="absolute inset-0 shadow-[inset_0_0_50px_red] animate-pulse"></div>
    </div>
  );

  const Slow = () => (
    <div className="absolute inset-0 pointer-events-none bg-blue-900/30 mix-blend-multiply backdrop-blur-[2px]">
        <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-6xl text-blue-200 opacity-50 animate-pulse">⏳</span>
        </div>
    </div>
  );

  const Blind = () => (
    <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle,transparent_20%,black_100%)] animate-[pulse_3s_infinite]">
        <div className="absolute inset-0 flex items-center justify-center">
            <EyeOff size={100} className="text-stone-800 opacity-50" />
        </div>
    </div>
  );

  const Silence = () => (
    <div className="absolute inset-0 pointer-events-none flex items-center justify-center bg-purple-900/20">
        <MicOff size={120} className="text-purple-400 opacity-80 animate-ping" />
        <div className="absolute inset-0 border-4 border-purple-500 rounded-full w-40 h-40 m-auto animate-spin border-t-transparent"></div>
    </div>
  );

  const Miss = () => (
    <div className="absolute inset-0 pointer-events-none flex items-center justify-center backdrop-blur-[1px]">
        <div className="text-4xl font-black text-stone-400 uppercase tracking-widest animate-[float-up_0.8s_ease-out_forwards] drop-shadow-md border-2 border-stone-500/50 rounded-lg px-4 py-2 bg-black/40 rotate-[-10deg]">
            MISS
        </div>
    </div>
  );

  // --- LOW HP ---
  const lowHpOpacity = hpPercentage < 30 ? ((30 - hpPercentage) / 30) * 0.6 : 0;

  return (
    <>
      <div 
        className="fixed inset-0 z-[190] pointer-events-none transition-opacity duration-500 ease-in-out"
        style={{ opacity: lowHpOpacity }}
      >
         <div className="absolute inset-0 shadow-[inset_0_0_150px_50px_rgba(100,0,0,0.8)] mix-blend-multiply animate-pulse"></div>
      </div>

      <div className="fixed inset-0 z-[200] pointer-events-none">
         {activeAnim === 'miss' && <Miss />}
         {activeAnim === 'slash' && <Slash />}
         {activeAnim === 'pierce' && <Pierce />}
         {activeAnim === 'blunt' && <Blunt />}
         {activeAnim === 'force' && <div className="absolute inset-0 bg-white/30 animate-flash"></div>}
         
         {activeAnim === 'blood_splash' && <BloodSplash />}
         {activeAnim === 'bow_shot' && <BowShot />}
         {activeAnim === 'dagger_slash' && <DaggerSlash />}
         {activeAnim === 'greatsword_swing' && <GreatswordSwing />}
         {activeAnim === 'hammer_smash' && <HammerSmash />}

         {(activeAnim === 'fire' || activeAnim === 'scorch') && <Fire />}
         {activeAnim === 'meteor' && <Meteor />}
         {activeAnim === 'divine_fire' && <DivineFire />}
         {(activeAnim === 'ice' || activeAnim === 'cold') && <Ice />}
         {activeAnim === 'blizzard' && <Blizzard />}
         {activeAnim === 'frost_ray' && <FrostRay />}
         
         {activeAnim === 'lightning' && <Lightning />}
         {activeAnim === 'chain_lightning' && <ChainLightning />}
         {activeAnim === 'shockwave_aoe' && <ShockwaveAOE />}
         
         {activeAnim === 'poison' && <Poison />}
         {activeAnim === 'acid' && <Acid />}
         
         {activeAnim === 'blood' && <Blood />}
         {activeAnim === 'blood_lance' && <BloodLance />}
         {activeAnim === 'crimson_pact' && <CrimsonPact />}
         {activeAnim === 'hemorrhage' && <div className="absolute inset-0 bg-red-500/20 animate-pulse"></div>}

         {(activeAnim === 'drain' || activeAnim === 'necrotic') && <Dark />}
         {activeAnim === 'hex' && <Hex />}
         {activeAnim === 'bane' && <Bane />}
         
         {(activeAnim === 'charm' || activeAnim === 'psychic') && <div className="absolute inset-0 bg-pink-500/20 mix-blend-overlay animate-pulse flex items-center justify-center text-6xl">💖</div>}
         
         {activeAnim === 'shield' && <ShieldAnim />}
         {activeAnim === 'mage_armor' && <MageArmor />}
         {activeAnim === 'entangle' && <Entangle />}
         {activeAnim === 'stone' && <div className="absolute inset-0 bg-stone-600/30 border-[50px] border-stone-800 animate-pulse"></div>}
         {activeAnim === 'frenzy' && <Frenzy />}
         {activeAnim === 'blind' && <Blind />}
         {activeAnim === 'silence' && <Silence />}
         {activeAnim === 'slow' && <Slow />}
         
         {activeAnim === 'heal' && <Heal />}
         {activeAnim === 'buff' && <Buff />}
         {activeAnim === 'strength' && <Strength />}
         {activeAnim === 'speed' && <Speed />}
         {activeAnim === 'clairvoyance' && <Clairvoyance />}
         {activeAnim === 'invisibility' && <Invisibility />}
         {activeAnim === 'teleport' && <Teleport />}
      </div>
    </>
  );
};
