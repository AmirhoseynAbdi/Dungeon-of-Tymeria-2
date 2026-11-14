import React, { useEffect, useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { VFXType } from '../types';
import { getVfxProfile, VFXProfile } from '../services/vfxService';

interface VFXLayerProps {
  effect: VFXType;
  hpPercentage: number; // 0 to 100
  onEffectComplete: () => void;
}

interface ParticleSeed {
  id: number;
  angle: number;
  distance: number;
  size: number;
  delay: number;
  duration: number;
  xOffset: number;
  yOffset: number;
}

/**
 *Rotating Arcane / Elemental Runic Circle rendered for spell invocations
 */
const ArcaneSigil: React.FC<{ profile: VFXProfile; size?: number }> = ({
  profile,
  size = 280
}) => {
  return (
    <motion.svg
      viewBox="0 0 200 200"
      style={{ width: size, height: size }}
      initial={{ opacity: 0, scale: 0.35, rotate: -45 }}
      animate={{
        opacity: [0, 0.9, 0.75, 0],
        scale: [0.35, 1.08, 1.16, 1.28],
        rotate: [-45, 25, 95]
      }}
      transition={{ duration: profile.durationMs / 1000, ease: 'easeOut' }}
      className="pointer-events-none select-none overflow-visible"
    >
      <defs>
        <radialGradient id={`sigil-glow-${profile.vfx}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={profile.primaryColor} stopOpacity="0.45" />
          <stop offset="65%" stopColor={profile.secondaryColor} stopOpacity="0.18" />
          <stop offset="100%" stopColor={profile.secondaryColor} stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Ambient Core Glow */}
      <circle cx="100" cy="100" r="88" fill={`url(#sigil-glow-${profile.vfx})`} />

      {/* Outer Runic Ring */}
      <circle
        cx="100"
        cy="100"
        r="86"
        fill="none"
        stroke={profile.primaryColor}
        strokeWidth="2.5"
        strokeDasharray="12 6 4 6"
      />
      <circle
        cx="100"
        cy="100"
        r="76"
        fill="none"
        stroke={profile.accentColor}
        strokeWidth="1.2"
        strokeOpacity="0.75"
      />

      {/* Inscribed Hexagram / Octagram Geometry */}
      <polygon
        points="100,18 171,141 29,141"
        fill="none"
        stroke={profile.primaryColor}
        strokeWidth="2"
        strokeOpacity="0.85"
      />
      <polygon
        points="100,182 171,59 29,59"
        fill="none"
        stroke={profile.secondaryColor}
        strokeWidth="2"
        strokeOpacity="0.85"
      />

      {/* Inner Astrolabe Ring */}
      <circle
        cx="100"
        cy="100"
        r="44"
        fill="none"
        stroke={profile.accentColor}
        strokeWidth="2"
        strokeDasharray="6 4"
      />

      {/* Cardinal Arcane Nodes */}
      {[0, 60, 120, 180, 240, 300].map(deg => {
        const rad = (deg * Math.PI) / 180;
        const cx = 100 + Math.cos(rad) * 76;
        const cy = 100 + Math.sin(rad) * 76;
        return (
          <g key={deg}>
            <circle
              cx={cx}
              cy={cy}
              r="4.5"
              fill={profile.accentColor}
              stroke={profile.primaryColor}
              strokeWidth="2"
            />
          </g>
        );
      })}
    </motion.svg>
  );
};

export const VFXLayer: React.FC<VFXLayerProps> = ({
  effect,
  hpPercentage,
  onEffectComplete
}) => {
  const [activeAnim, setActiveAnim] = useState<VFXType>(null);
  const [castKey, setCastKey] = useState(0);

  const profile = useMemo(() => getVfxProfile(activeAnim || effect), [activeAnim, effect]);

  // Deterministic particle seeds per cast so renders are smooth and jitter-free
  const particles = useMemo<ParticleSeed[]>(() => {
    return Array.from({ length: 22 }).map((_, i) => {
      const angle = (i / 22) * Math.PI * 2 + (i % 3) * 0.2;
      const distance = 70 + ((i * 37) % 160);
      return {
        id: i,
        angle,
        distance,
        size: 5 + ((i * 13) % 10),
        delay: (i % 6) * 0.035,
        duration: 0.45 + (i % 5) * 0.08,
        xOffset: ((i * 29) % 84) + 8,
        yOffset: ((i * 43) % 76) + 12
      };
    });
  }, [castKey]);

  useEffect(() => {
    if (effect) {
      setActiveAnim(effect);
      setCastKey(prev => prev + 1);
      const vfxProfile = getVfxProfile(effect);
      const timer = setTimeout(() => {
        setActiveAnim(null);
        onEffectComplete();
      }, vfxProfile.durationMs);
      return () => clearTimeout(timer);
    }
  }, [effect, onEffectComplete]);

  const isCritical = hpPercentage <= 25 && hpPercentage > 0;
  const isBloodied = hpPercentage <= 50 && hpPercentage > 25;
  const durSec = profile.durationMs / 1000;

  return (
    <div
      className="fixed inset-0 pointer-events-none z-[75] overflow-hidden"
      data-testid="vfx-layer"
      data-active-vfx={activeAnim || 'none'}
    >
      {/* 1. PERSISTENT HEALTH VIGNETTE */}
      <div
        className={`absolute inset-0 transition-opacity duration-700 ${
          isCritical ? 'opacity-90 animate-pulse' : isBloodied ? 'opacity-45' : 'opacity-0'
        }`}
        style={{
          background:
            'radial-gradient(circle, transparent 52%, rgba(127, 29, 29, 0.45) 82%, rgba(69, 10, 10, 0.85) 100%)'
        }}
      />

      {/* 2. ACTIVE SPELL & COMBAT CHOREOGRAPHY */}
      <AnimatePresence mode="wait">
        {activeAnim && (
          <motion.div
            key={`${activeAnim}-${castKey}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            className="absolute inset-0 flex items-center justify-center"
          >
            {/* Atmospheric Screen-Space Elemental Flash */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 0.42, 0.18, 0] }}
              transition={{ duration: durSec, ease: 'easeOut' }}
              className="absolute inset-0"
              style={{
                background: `radial-gradient(circle at 50% 50%, ${profile.glowColor} 0%, transparent 68%)`
              }}
            />

            {/* Spell School Invocation Header Banner */}
            {profile.isSpell && (
              <motion.div
                initial={{ opacity: 0, y: -18, scale: 0.9 }}
                animate={{ opacity: [0, 1, 1, 0], y: [-18, 0, 0, -10], scale: [0.9, 1, 1, 0.96] }}
                transition={{ duration: durSec, times: [0, 0.18, 0.78, 1] }}
                className="absolute top-14 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-stone-950/90 border shadow-2xl"
                style={{
                  borderColor: profile.primaryColor,
                  boxShadow: `0 0 24px ${profile.glowColor}`
                }}
              >
                <span
                  className="w-2 h-2 rounded-full animate-ping"
                  style={{ backgroundColor: profile.accentColor }}
                />
                <span
                  className="text-[10px] font-black tracking-[0.25em] uppercase"
                  style={{ color: profile.primaryColor }}
                >
                  {profile.school}
                </span>
                <span className="text-stone-600">•</span>
                <span className="text-xs font-serif font-bold tracking-wider text-stone-100">
                  {profile.label}
                </span>
              </motion.div>
            )}

            {/* Rotating Arcane Invocation Sigil Behind Spell Effects */}
            {profile.isSpell && (
              <div className="absolute inset-0 flex items-center justify-center">
                <ArcaneSigil
                  profile={profile}
                  size={
                    activeAnim === 'meteor' ||
                    activeAnim === 'chain_lightning' ||
                    activeAnim === 'blizzard'
                      ? 390
                      : 300
                  }
                />
              </div>
            )}

            {/* =================================================================
                PYROMANCY: FIRE / SCORCH / METEOR / DIVINE_FIRE
               ================================================================= */}
            {activeAnim === 'fire' && (
              <div className="relative w-full h-full flex items-center justify-center">
                {/* Streaking Fire Bolt Projectile -> Core Detonation */}
                <motion.svg viewBox="0 0 800 500" className="w-full h-full max-w-5xl max-h-[600px]">
                  <defs>
                    <radialGradient id="fireball-grad" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#ffffff" />
                      <stop offset="35%" stopColor="#fef08a" />
                      <stop offset="70%" stopColor="#f97316" />
                      <stop offset="100%" stopColor="#dc2626" stopOpacity="0" />
                    </radialGradient>
                  </defs>
                  {/* Comet Trail */}
                  <motion.path
                    d="M 140 330 Q 280 240 400 250"
                    fill="none"
                    stroke="url(#fireball-grad)"
                    strokeWidth="26"
                    strokeLinecap="round"
                    initial={{ pathLength: 0, opacity: 0 }}
                    animate={{ pathLength: [0, 1, 1], opacity: [0, 1, 0] }}
                    transition={{ duration: durSec * 0.55, ease: 'easeOut' }}
                  />
                  {/* Expanding Solar Fireball Core */}
                  <motion.circle
                    cx="400"
                    cy="250"
                    r="95"
                    fill="url(#fireball-grad)"
                    initial={{ scale: 0.1, opacity: 0 }}
                    animate={{ scale: [0.1, 1.35, 1.75], opacity: [0, 1, 0] }}
                    transition={{ duration: durSec * 0.85, delay: durSec * 0.12, ease: 'easeOut' }}
                  />
                  {/* Roaring Flame Crown Blades */}
                  {[0, 45, 90, 135, 180, 225, 270, 315].map(deg => (
                    <motion.path
                      key={deg}
                      d="M 400 250 Q 418 165 400 105 Q 382 165 400 250"
                      fill="#fb923c"
                      stroke="#fef08a"
                      strokeWidth="2"
                      style={{ transformOrigin: '400px 250px', rotate: `${deg}deg` }}
                      initial={{ scaleY: 0.2, opacity: 0 }}
                      animate={{ scaleY: [0.2, 1.35, 0.8], opacity: [0, 0.95, 0] }}
                      transition={{ duration: durSec * 0.75, delay: durSec * 0.15 }}
                    />
                  ))}
                  {/* Heat Shockwave Ring */}
                  <motion.circle
                    cx="400"
                    cy="250"
                    r="130"
                    fill="none"
                    stroke="#fef08a"
                    strokeWidth="5"
                    initial={{ scale: 0.2, opacity: 1 }}
                    animate={{ scale: 1.7, opacity: 0 }}
                    transition={{ duration: durSec * 0.8, delay: durSec * 0.15, ease: 'easeOut' }}
                  />
                </motion.svg>
              </div>
            )}

            {activeAnim === 'scorch' && (
              <motion.svg viewBox="0 0 800 500" className="w-full h-full max-w-5xl max-h-[600px]">
                {/* Three Searing Plasma Lances */}
                {[
                  { d: 'M 150 320 Q 380 130 630 185', cy: 185, delay: 0 },
                  { d: 'M 150 250 L 640 250', cy: 250, delay: 0.08 },
                  { d: 'M 150 180 Q 380 370 630 315', cy: 315, delay: 0.16 }
                ].map((beam, idx) => (
                  <g key={idx}>
                    {/* Outer Red/Orange Plasma Sheath */}
                    <motion.path
                      d={beam.d}
                      fill="none"
                      stroke="#ea580c"
                      strokeWidth="18"
                      strokeLinecap="round"
                      style={{ filter: 'drop-shadow(0 0 16px #ef4444)' }}
                      initial={{ pathLength: 0, opacity: 0 }}
                      animate={{ pathLength: [0, 1, 1], opacity: [0, 1, 0] }}
                      transition={{ duration: durSec * 0.72, delay: beam.delay, ease: 'easeOut' }}
                    />
                    {/* Inner White-Hot Core */}
                    <motion.path
                      d={beam.d}
                      fill="none"
                      stroke="#fef08a"
                      strokeWidth="6"
                      strokeLinecap="round"
                      initial={{ pathLength: 0, opacity: 0 }}
                      animate={{ pathLength: [0, 1, 1], opacity: [0, 1, 0] }}
                      transition={{ duration: durSec * 0.72, delay: beam.delay, ease: 'easeOut' }}
                    />
                    {/* Target Impact Burst */}
                    <motion.circle
                      cx="635"
                      cy={beam.cy}
                      r="38"
                      fill="#fb923c"
                      stroke="#fef08a"
                      strokeWidth="4"
                      initial={{ scale: 0, opacity: 0 }}
                      animate={{ scale: [0, 1.4, 1.8], opacity: [0, 1, 0] }}
                      transition={{ duration: durSec * 0.55, delay: beam.delay + 0.1 }}
                    />
                  </g>
                ))}
              </motion.svg>
            )}

            {activeAnim === 'meteor' && (
              <motion.svg viewBox="0 0 800 500" className="w-full h-full max-w-5xl max-h-[600px]">
                <defs>
                  <radialGradient id="meteor-core" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#ffffff" />
                    <stop offset="30%" stopColor="#fde047" />
                    <stop offset="65%" stopColor="#ea580c" />
                    <stop offset="100%" stopColor="#7f1d1d" stopOpacity="0" />
                  </radialGradient>
                </defs>

                {/* Diagonally Falling Astral Meteor */}
                <motion.g
                  initial={{ x: -280, y: -240, scale: 0.5, opacity: 0 }}
                  animate={{
                    x: [-280, 0, 0],
                    y: [-240, 0, 0],
                    scale: [0.5, 1.15, 0.2],
                    opacity: [0, 1, 0]
                  }}
                  transition={{ duration: durSec * 0.52, times: [0, 0.85, 1], ease: 'easeIn' }}
                >
                  {/* Wake Plume */}
                  <path
                    d="M 400 250 L 180 40 L 235 10 Z"
                    fill="#f97316"
                    fillOpacity="0.75"
                  />
                  {/* Molten Asteroid Body */}
                  <circle cx="400" cy="250" r="52" fill="#7f1d1d" stroke="#fde047" strokeWidth="5" />
                  <path
                    d="M 370 235 L 415 265 M 385 275 L 425 225"
                    stroke="#fef08a"
                    strokeWidth="5"
                    strokeLinecap="round"
                  />
                </motion.g>

                {/* Cataclysmic Ground Impact & Tectonic Magma Rings */}
                <motion.circle
                  cx="400"
                  cy="265"
                  r="170"
                  fill="url(#meteor-core)"
                  initial={{ scale: 0, opacity: 0 }}
                  animate={{ scale: [0, 1.45, 1.9], opacity: [0, 1, 0] }}
                  transition={{ duration: durSec * 0.6, delay: durSec * 0.42, ease: 'easeOut' }}
                />
                <motion.ellipse
                  cx="400"
                  cy="290"
                  rx="240"
                  ry="75"
                  fill="none"
                  stroke="#fef08a"
                  strokeWidth="7"
                  initial={{ scale: 0.1, opacity: 0 }}
                  animate={{ scale: [0.1, 1.3, 1.65], opacity: [0, 1, 0] }}
                  transition={{ duration: durSec * 0.58, delay: durSec * 0.44, ease: 'easeOut' }}
                />
                <motion.ellipse
                  cx="400"
                  cy="290"
                  rx="180"
                  ry="55"
                  fill="none"
                  stroke="#ef4444"
                  strokeWidth="5"
                  strokeDasharray="18 10"
                  initial={{ scale: 0.1, opacity: 0 }}
                  animate={{ scale: [0.1, 1.5, 1.9], opacity: [0, 0.9, 0] }}
                  transition={{ duration: durSec * 0.58, delay: durSec * 0.48, ease: 'easeOut' }}
                />
              </motion.svg>
            )}

            {activeAnim === 'divine_fire' && (
              <motion.svg viewBox="0 0 800 500" className="w-full h-full max-w-5xl max-h-[600px]">
                <defs>
                  <linearGradient id="celestial-pillar" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#f97316" stopOpacity="0" />
                    <stop offset="25%" stopColor="#facc15" stopOpacity="0.7" />
                    <stop offset="50%" stopColor="#ffffff" stopOpacity="0.98" />
                    <stop offset="75%" stopColor="#facc15" stopOpacity="0.7" />
                    <stop offset="100%" stopColor="#f97316" stopOpacity="0" />
                  </linearGradient>
                </defs>
                {/* Consecrated Solar Pillar */}
                <motion.rect
                  x="310"
                  y="0"
                  width="180"
                  height="500"
                  fill="url(#celestial-pillar)"
                  initial={{ scaleX: 0.05, opacity: 0 }}
                  animate={{ scaleX: [0.05, 1.2, 0.85, 0], opacity: [0, 1, 0.9, 0] }}
                  transition={{ duration: durSec, ease: 'easeOut' }}
                  style={{ transformOrigin: '400px 250px' }}
                />
                {/* Seraphic Halo Rings */}
                {[160, 250, 340].map((cy, i) => (
                  <motion.ellipse
                    key={cy}
                    cx="400"
                    cy={cy}
                    rx="135"
                    ry="36"
                    fill="none"
                    stroke="#fef08a"
                    strokeWidth="4"
                    initial={{ scale: 0.3, opacity: 0 }}
                    animate={{ scale: [0.3, 1.25, 1.5], opacity: [0, 1, 0] }}
                    transition={{ duration: durSec * 0.75, delay: i * 0.08 }}
                  />
                ))}
              </motion.svg>
            )}

            {/* =================================================================
                CRYOMANCY: FROST_RAY / ICE / COLD / BLIZZARD
               ================================================================= */}
            {activeAnim === 'frost_ray' && (
              <motion.svg viewBox="0 0 800 500" className="w-full h-full max-w-5xl max-h-[600px]">
                {/* Emitter Hexagonal Lens */}
                <motion.polygon
                  points="160,210 195,230 195,270 160,290 125,270 125,230"
                  fill="rgba(103, 232, 249, 0.28)"
                  stroke="#67e8f9"
                  strokeWidth="4"
                  initial={{ scale: 0, rotate: -60, opacity: 0 }}
                  animate={{ scale: [0, 1.25, 1.05], rotate: [-60, 30, 60], opacity: [0, 1, 0] }}
                  transition={{ duration: durSec * 0.85 }}
                  style={{ transformOrigin: '160px 250px' }}
                />
                {/* Subzero Outer Beam (using path so pathLength animates reliably) */}
                <motion.path
                  d="M 160 250 L 640 250"
                  fill="none"
                  stroke="#0ea5e9"
                  strokeWidth="26"
                  strokeLinecap="round"
                  style={{ filter: 'drop-shadow(0 0 18px #38bdf8)' }}
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: [0, 1, 1], opacity: [0, 0.95, 0] }}
                  transition={{ duration: durSec * 0.78, ease: 'easeOut' }}
                />
                {/* Crystalline Core Beam */}
                <motion.path
                  d="M 160 250 L 640 250"
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="9"
                  strokeLinecap="round"
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: [0, 1, 1], opacity: [0, 1, 0] }}
                  transition={{ duration: durSec * 0.78, ease: 'easeOut' }}
                />
                {/* Shattering Ice Crystal Shards at Center & Impact Point */}
                {[400, 640].map((cx, groupIdx) =>
                  [0, 45, 90, 135, 180, 225, 270, 315].map(deg => (
                    <motion.polygon
                      key={`${cx}-${deg}`}
                      points={`${cx},250 ${cx + 10},185 ${cx},158 ${cx - 10},185`}
                      fill="#e0f2fe"
                      stroke="#38bdf8"
                      strokeWidth="2"
                      style={{ transformOrigin: `${cx}px 250px`, rotate: `${deg}deg` }}
                      initial={{ scale: 0, opacity: 0 }}
                      animate={{ scale: [0, 1.25, 1.55], opacity: [0, 1, 0] }}
                      transition={{
                        duration: durSec * 0.68,
                        delay: groupIdx * 0.08 + 0.06
                      }}
                    />
                  ))
                )}
              </motion.svg>
            )}

            {(activeAnim === 'ice' || activeAnim === 'cold' || activeAnim === 'blizzard') && (
              <motion.svg viewBox="0 0 800 500" className="w-full h-full max-w-5xl max-h-[600px]">
                {/* Erupting Glacial Spires */}
                {[
                  { x: 310, h: 190, rot: -14, delay: 0 },
                  { x: 400, h: 250, rot: 0, delay: 0.06 },
                  { x: 490, h: 190, rot: 14, delay: 0.12 }
                ].map((spire, idx) => (
                  <motion.polygon
                    key={idx}
                    points={`${spire.x},380 ${spire.x - 38},380 ${spire.x},${380 - spire.h} ${spire.x + 38},380`}
                    fill="rgba(186, 230, 253, 0.78)"
                    stroke="#ffffff"
                    strokeWidth="3"
                    style={{
                      transformOrigin: `${spire.x}px 380px`,
                      rotate: `${spire.rot}deg`,
                      filter: 'drop-shadow(0 0 18px #38bdf8)'
                    }}
                    initial={{ scaleY: 0, opacity: 0 }}
                    animate={{ scaleY: [0, 1.15, 1], opacity: [0, 0.95, 0] }}
                    transition={{ duration: durSec * 0.8, delay: spire.delay, ease: 'easeOut' }}
                  />
                ))}
                {/* 6-Pointed Crystalline Snowflake Nova */}
                {[0, 60, 120, 180, 240, 300].map(deg => (
                  <motion.g
                    key={deg}
                    style={{ transformOrigin: '400px 250px', rotate: `${deg}deg` }}
                    initial={{ scale: 0.2, opacity: 0 }}
                    animate={{ scale: [0.2, 1.3, 1.6], opacity: [0, 1, 0] }}
                    transition={{ duration: durSec * 0.85 }}
                  >
                    <line x1="400" y1="250" x2="400" y2="110" stroke="#e0f2fe" strokeWidth="4" />
                    <line x1="400" y1="155" x2="380" y2="135" stroke="#7dd3fc" strokeWidth="3" />
                    <line x1="400" y1="155" x2="420" y2="135" stroke="#7dd3fc" strokeWidth="3" />
                  </motion.g>
                ))}
              </motion.svg>
            )}

            {/* =================================================================
                ELECTROMANCY: LIGHTNING / CHAIN_LIGHTNING / SHOCKWAVE_AOE
               ================================================================= */}
            {(activeAnim === 'lightning' || activeAnim === 'chain_lightning') && (
              <motion.svg viewBox="0 0 800 500" className="w-full h-full max-w-5xl max-h-[600px]">
                {/* High-Voltage Sky-to-Ground Main Thunderbolt */}
                <motion.path
                  d="M 410 0 L 365 115 L 435 145 L 355 265 L 420 285 L 385 430"
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="18"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{ filter: 'drop-shadow(0 0 24px #fde047)' }}
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: [0, 1, 1], opacity: [0, 1, 0.2, 1, 0] }}
                  transition={{ duration: durSec * 0.85 }}
                />
                <motion.path
                  d="M 410 0 L 365 115 L 435 145 L 355 265 L 420 285 L 385 430"
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: [0, 1, 1], opacity: [0, 1, 0.3, 1, 0] }}
                  transition={{ duration: durSec * 0.85 }}
                />

                {/* Chain Lightning Secondary Jumping Arcs */}
                {activeAnim === 'chain_lightning' && (
                  <>
                    <motion.path
                      d="M 355 265 L 265 220 L 210 290 L 135 255"
                      fill="none"
                      stroke="#fde047"
                      strokeWidth="7"
                      strokeLinecap="round"
                      initial={{ pathLength: 0, opacity: 0 }}
                      animate={{ pathLength: [0, 1], opacity: [0, 1, 0] }}
                      transition={{ duration: durSec * 0.65, delay: 0.12 }}
                    />
                    <motion.path
                      d="M 420 285 L 520 230 L 585 295 L 675 245"
                      fill="none"
                      stroke="#fde047"
                      strokeWidth="7"
                      strokeLinecap="round"
                      initial={{ pathLength: 0, opacity: 0 }}
                      animate={{ pathLength: [0, 1], opacity: [0, 1, 0] }}
                      transition={{ duration: durSec * 0.65, delay: 0.18 }}
                    />
                    {[
                      { cx: 135, cy: 255 },
                      { cx: 385, cy: 320 },
                      { cx: 675, cy: 245 }
                    ].map((node, idx) => (
                      <motion.circle
                        key={idx}
                        cx={node.cx}
                        cy={node.cy}
                        r="34"
                        fill="none"
                        stroke="#fde047"
                        strokeWidth="4"
                        initial={{ scale: 0.2, opacity: 0 }}
                        animate={{ scale: [0.2, 1.5, 1.9], opacity: [0, 1, 0] }}
                        transition={{ duration: durSec * 0.55, delay: 0.15 + idx * 0.08 }}
                      />
                    ))}
                  </>
                )}

                {/* Plasma Impact Crater Ring */}
                <motion.ellipse
                  cx="385"
                  cy="410"
                  rx="150"
                  ry="42"
                  fill="none"
                  stroke="#fde047"
                  strokeWidth="5"
                  initial={{ scale: 0.2, opacity: 0 }}
                  animate={{ scale: [0.2, 1.4, 1.8], opacity: [0, 1, 0] }}
                  transition={{ duration: durSec * 0.7, delay: 0.1 }}
                />
              </motion.svg>
            )}

            {/* =================================================================
                ARCANE & FORCE: FORCE (MAGIC MISSILE) / MAGE_ARMOR / TELEPORT / ETC
               ================================================================= */}
            {activeAnim === 'force' && (
              <motion.svg viewBox="0 0 800 500" className="w-full h-full max-w-5xl max-h-[600px]">
                {/* 4 Curving Magic Missile Astral Darts Converging on Target */}
                {[
                  { d: 'M 110 260 Q 280 70 520 240', delay: 0 },
                  { d: 'M 110 260 Q 280 430 520 260', delay: 0.07 },
                  { d: 'M 110 260 Q 320 150 520 250', delay: 0.14 },
                  { d: 'M 110 260 Q 320 350 520 250', delay: 0.21 }
                ].map((missile, idx) => (
                  <g key={idx}>
                    <motion.path
                      d={missile.d}
                      fill="none"
                      stroke="#d946ef"
                      strokeWidth="12"
                      strokeLinecap="round"
                      style={{ filter: 'drop-shadow(0 0 14px #c084fc)' }}
                      initial={{ pathLength: 0, opacity: 0 }}
                      animate={{ pathLength: [0, 1], opacity: [0, 1, 0] }}
                      transition={{ duration: durSec * 0.62, delay: missile.delay, ease: 'easeOut' }}
                    />
                    <motion.path
                      d={missile.d}
                      fill="none"
                      stroke="#ffffff"
                      strokeWidth="4"
                      strokeLinecap="round"
                      initial={{ pathLength: 0, opacity: 0 }}
                      animate={{ pathLength: [0, 1], opacity: [0, 1, 0] }}
                      transition={{ duration: durSec * 0.62, delay: missile.delay, ease: 'easeOut' }}
                    />
                  </g>
                ))}
                {/* Astral Starburst Detonation at Convergence Point */}
                <motion.polygon
                  points="520,155 542,228 615,250 542,272 520,345 498,272 425,250 498,228"
                  fill="#fae8ff"
                  stroke="#d946ef"
                  strokeWidth="4"
                  style={{ transformOrigin: '520px 250px' }}
                  initial={{ scale: 0, rotate: 0, opacity: 0 }}
                  animate={{ scale: [0, 1.35, 1.75], rotate: [0, 45, 90], opacity: [0, 1, 0] }}
                  transition={{ duration: durSec * 0.58, delay: durSec * 0.28 }}
                />
              </motion.svg>
            )}

            {(activeAnim === 'mage_armor' || activeAnim === 'shield' || activeAnim === 'stone') && (
              <motion.svg viewBox="0 0 800 500" className="w-full h-full max-w-5xl max-h-[600px]">
                {/* Interlocking Hexagonal / Heraldic Ward Matrix */}
                {[
                  { cx: 400, cy: 250, r: 95, delay: 0 },
                  { cx: 400, cy: 165, r: 52, delay: 0.06 },
                  { cx: 325, cy: 295, r: 52, delay: 0.12 },
                  { cx: 475, cy: 295, r: 52, delay: 0.18 }
                ].map((hex, i) => (
                  <motion.polygon
                    key={i}
                    points={`${hex.cx},${hex.cy - hex.r} ${hex.cx + hex.r * 0.86},${hex.cy - hex.r * 0.5} ${hex.cx + hex.r * 0.86},${hex.cy + hex.r * 0.5} ${hex.cx},${hex.cy + hex.r} ${hex.cx - hex.r * 0.86},${hex.cy + hex.r * 0.5} ${hex.cx - hex.r * 0.86},${hex.cy - hex.r * 0.5}`}
                    fill={profile.glowColor}
                    stroke={profile.primaryColor}
                    strokeWidth="4"
                    style={{ transformOrigin: `${hex.cx}px ${hex.cy}px` }}
                    initial={{ scale: 0.2, opacity: 0 }}
                    animate={{ scale: [0.2, 1.1, 1], opacity: [0, 0.9, 0] }}
                    transition={{ duration: durSec * 0.82, delay: hex.delay }}
                  />
                ))}
              </motion.svg>
            )}

            {/* =================================================================
                HOLY & RESTORATION: HEAL / BUFF
               ================================================================= */}
            {(activeAnim === 'heal' || activeAnim === 'buff') && (
              <motion.svg viewBox="0 0 800 500" className="w-full h-full max-w-5xl max-h-[600px]">
                <defs>
                  <linearGradient id="sanctuary-beam" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor={profile.primaryColor} stopOpacity="0" />
                    <stop offset="50%" stopColor={profile.primaryColor} stopOpacity="0.55" />
                    <stop offset="100%" stopColor={profile.primaryColor} stopOpacity="0" />
                  </linearGradient>
                </defs>
                {/* Sanctuary Cathedral Beam */}
                <motion.rect
                  x="290"
                  y="0"
                  width="220"
                  height="500"
                  fill="url(#sanctuary-beam)"
                  initial={{ opacity: 0, scaleX: 0.3 }}
                  animate={{ opacity: [0, 0.95, 0], scaleX: [0.3, 1.15, 1.4] }}
                  transition={{ duration: durSec }}
                  style={{ transformOrigin: '400px 250px' }}
                />
                {/* Ascending Vitality Crosses / Chevrons */}
                {[0, 1, 2, 3, 4].map(i => {
                  const x = 310 + i * 45;
                  return (
                    <motion.g
                      key={i}
                      initial={{ y: 90, opacity: 0, scale: 0.6 }}
                      animate={{ y: -110, opacity: [0, 1, 0], scale: [0.6, 1.15, 0.9] }}
                      transition={{ duration: durSec * 0.78, delay: i * 0.07, ease: 'easeOut' }}
                    >
                      {activeAnim === 'heal' ? (
                        <path
                          d={`M ${x} 230 L ${x} 270 M ${x - 20} 250 L ${x + 20} 250`}
                          stroke="#bbf7d0"
                          strokeWidth="7"
                          strokeLinecap="round"
                        />
                      ) : (
                        <path
                          d={`M ${x - 22} 265 L ${x} 240 L ${x + 22} 265`}
                          fill="none"
                          stroke="#fef08a"
                          strokeWidth="7"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      )}
                    </motion.g>
                  );
                })}
              </motion.svg>
            )}

            {/* =================================================================
                HEMOMANCY & SHADOW: BLOOD_LANCE / DRAIN / HEX / NECROTIC / CRIMSON_PACT
               ================================================================= */}
            {(activeAnim === 'blood_lance' ||
              activeAnim === 'blood' ||
              activeAnim === 'hemorrhage' ||
              activeAnim === 'crimson_pact') && (
              <motion.svg viewBox="0 0 800 500" className="w-full h-full max-w-5xl max-h-[600px]">
                {/* Impaling Crimson Spear */}
                <motion.g
                  initial={{ x: -260, opacity: 0 }}
                  animate={{ x: [-260, 40, 95], opacity: [0, 1, 0] }}
                  transition={{ duration: durSec * 0.78, ease: 'easeOut' }}
                >
                  <polygon
                    points="120,250 480,232 540,220 640,250 540,280 480,268"
                    fill="#dc2626"
                    stroke="#fca5a5"
                    strokeWidth="3"
                    style={{ filter: 'drop-shadow(0 0 20px #ef4444)' }}
                  />
                </motion.g>
                {/* Sanguine Burst Rings */}
                {[360, 520].map((cx, i) => (
                  <motion.ellipse
                    key={cx}
                    cx={cx}
                    cy="250"
                    rx="38"
                    ry="95"
                    fill="none"
                    stroke="#ef4444"
                    strokeWidth="5"
                    initial={{ scale: 0.2, opacity: 0 }}
                    animate={{ scale: [0.2, 1.35, 1.75], opacity: [0, 1, 0] }}
                    transition={{ duration: durSec * 0.65, delay: 0.1 + i * 0.1 }}
                  />
                ))}
              </motion.svg>
            )}

            {(activeAnim === 'drain' ||
              activeAnim === 'necrotic' ||
              activeAnim === 'hex' ||
              activeAnim === 'bane' ||
              activeAnim === 'psychic' ||
              activeAnim === 'charm' ||
              activeAnim === 'slow' ||
              activeAnim === 'silence' ||
              activeAnim === 'blind' ||
              activeAnim === 'teleport' ||
              activeAnim === 'clairvoyance' ||
              activeAnim === 'invisibility') && (
              <motion.svg viewBox="0 0 800 500" className="w-full h-full max-w-5xl max-h-[600px]">
                {/* Siphoning / Eldritch Spiral Waves */}
                <motion.path
                  d="M 580 250 C 460 120, 320 380, 180 250"
                  fill="none"
                  stroke={profile.primaryColor}
                  strokeWidth="8"
                  strokeDasharray="16 10"
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: [0, 1], opacity: [0, 1, 0] }}
                  transition={{ duration: durSec * 0.8 }}
                />
                <motion.path
                  d="M 580 250 C 460 380, 320 120, 180 250"
                  fill="none"
                  stroke={profile.secondaryColor}
                  strokeWidth="8"
                  strokeDasharray="16 10"
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: [0, 1], opacity: [0, 1, 0] }}
                  transition={{ duration: durSec * 0.8, delay: 0.08 }}
                />
                {/* Central Occult Eye / Resonance Core */}
                <motion.circle
                  cx="400"
                  cy="250"
                  r="64"
                  fill="none"
                  stroke={profile.accentColor}
                  strokeWidth="4"
                  initial={{ scale: 0.2, opacity: 0 }}
                  animate={{ scale: [0.2, 1.35, 1.75], opacity: [0, 1, 0] }}
                  transition={{ duration: durSec * 0.78 }}
                />
              </motion.svg>
            )}

            {/* =================================================================
                NATURE: ENTANGLE / POISON / ACID
               ================================================================= */}
            {(activeAnim === 'entangle' || activeAnim === 'poison' || activeAnim === 'acid') && (
              <motion.svg viewBox="0 0 800 500" className="w-full h-full max-w-5xl max-h-[600px]">
                {/* Coiling Sylvan Briar Vines / Caustic Tendrils */}
                {[280, 360, 440, 520].map((x, idx) => (
                  <motion.path
                    key={x}
                    d={`M ${x} 480 Q ${x - 45} 340 ${x + 25} 240 T ${x - 15} 95`}
                    fill="none"
                    stroke={profile.primaryColor}
                    strokeWidth="12"
                    strokeLinecap="round"
                    initial={{ pathLength: 0, opacity: 0 }}
                    animate={{ pathLength: [0, 1, 1], opacity: [0, 0.95, 0] }}
                    transition={{ duration: durSec * 0.82, delay: idx * 0.06 }}
                  />
                ))}
              </motion.svg>
            )}

            {/* =================================================================
                MARTIAL WEAPON & PHYSICAL CHOREOGRAPHY
               ================================================================= */}
            {!profile.isSpell && activeAnim !== 'miss' && (
              <motion.svg viewBox="0 0 800 500" className="w-full h-full max-w-5xl max-h-[600px]">
                {/* Crescent Steel Slash Arc */}
                <motion.path
                  d="M 220 390 Q 400 180 590 110"
                  fill="none"
                  stroke={profile.primaryColor}
                  strokeWidth="18"
                  strokeLinecap="round"
                  style={{ filter: `drop-shadow(0 0 16px ${profile.secondaryColor})` }}
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: [0, 1, 1], opacity: [0, 1, 0] }}
                  transition={{ duration: durSec * 0.72, ease: 'easeOut' }}
                />
                {(activeAnim === 'dagger_slash' ||
                  activeAnim === 'frenzy' ||
                  activeAnim === 'greatsword_swing') && (
                  <motion.path
                    d="M 220 110 Q 400 300 590 390"
                    fill="none"
                    stroke={profile.accentColor}
                    strokeWidth="14"
                    strokeLinecap="round"
                    initial={{ pathLength: 0, opacity: 0 }}
                    animate={{ pathLength: [0, 1, 1], opacity: [0, 1, 0] }}
                    transition={{ duration: durSec * 0.72, delay: 0.08, ease: 'easeOut' }}
                  />
                )}
              </motion.svg>
            )}

            {/* =================================================================
                ELEMENTAL & ARCANE BURST PARTICLES (ALL EFFECTS)
               ================================================================= */}
            <div className="absolute inset-0 flex items-center justify-center">
              {particles.map(p => {
                const tx = Math.cos(p.angle) * p.distance;
                const ty = Math.sin(p.angle) * p.distance;
                return (
                  <motion.div
                    key={p.id}
                    initial={{ x: 0, y: 0, scale: 0, opacity: 0 }}
                    animate={{
                      x: [0, tx],
                      y: [0, ty],
                      scale: [0, 1.35, 0],
                      opacity: [0, 1, 0]
                    }}
                    transition={{
                      duration: p.duration,
                      delay: p.delay,
                      ease: 'easeOut'
                    }}
                    className="absolute rounded-full"
                    style={{
                      width: p.size,
                      height: p.size,
                      backgroundColor: p.id % 2 === 0 ? profile.accentColor : profile.primaryColor,
                      boxShadow: `0 0 12px ${profile.primaryColor}`
                    }}
                  />
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
