import React from 'react';
import { motion, MotionValue, useTransform } from 'framer-motion';
import { BiomeType, BIOME_URLS } from '../services/assetService';

interface PopupBiomeStageProps {
  biome: BiomeType;
  dragX: MotionValue<number>;
  dragY: MotionValue<number>;
}

interface BiomePalette {
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  fogColor: string;
  particleColor: string;
  rimLight: string;
  groundTop: string;
  groundMid: string;
  groundDeep: string;
}

const BIOME_PALETTES: Record<BiomeType, BiomePalette> = {
  forest: {
    skyTop: '#040906',
    skyMid: '#0b1911',
    skyBottom: '#050c08',
    fogColor: 'rgba(34, 84, 53, 0.28)',
    particleColor: '#a3e635',
    rimLight: '#4d7c0f',
    groundTop: '#162819',
    groundMid: '#0f1c12',
    groundDeep: '#070d08',
  },
  desert: {
    skyTop: '#120804',
    skyMid: '#2a1409',
    skyBottom: '#140904',
    fogColor: 'rgba(180, 95, 38, 0.25)',
    particleColor: '#fbbf24',
    rimLight: '#d97706',
    groundTop: '#3b2110',
    groundMid: '#261409',
    groundDeep: '#120904',
  },
  mountain: {
    skyTop: '#060a10',
    skyMid: '#121d2b',
    skyBottom: '#080d14',
    fogColor: 'rgba(100, 135, 175, 0.24)',
    particleColor: '#e2e8f0',
    rimLight: '#64748b',
    groundTop: '#1e293b',
    groundMid: '#111827',
    groundDeep: '#070b12',
  },
  dungeon: {
    skyTop: '#050407',
    skyMid: '#130f1c',
    skyBottom: '#07050a',
    fogColor: 'rgba(139, 92, 246, 0.18)',
    particleColor: '#fb923c',
    rimLight: '#c2410c',
    groundTop: '#1c1917',
    groundMid: '#131110',
    groundDeep: '#090807',
  },
  swamp: {
    skyTop: '#040908',
    skyMid: '#0d1f1a',
    skyBottom: '#050d0b',
    fogColor: 'rgba(45, 138, 108, 0.28)',
    particleColor: '#34d399',
    rimLight: '#059669',
    groundTop: '#132620',
    groundMid: '#0b1714',
    groundDeep: '#050b09',
  },
  tundra: {
    skyTop: '#050b14',
    skyMid: '#0f2238',
    skyBottom: '#07111e',
    fogColor: 'rgba(125, 211, 252, 0.25)',
    particleColor: '#f0f9ff',
    rimLight: '#38bdf8',
    groundTop: '#1e3a5f',
    groundMid: '#12243d',
    groundDeep: '#08111e',
  },
  city: {
    skyTop: '#08070c',
    skyMid: '#181424',
    skyBottom: '#0b0912',
    fogColor: 'rgba(217, 160, 68, 0.20)',
    particleColor: '#fcd34d',
    rimLight: '#b45309',
    groundTop: '#27242d',
    groundMid: '#18161c',
    groundDeep: '#0c0b0e',
  },
  town: {
    skyTop: '#090705',
    skyMid: '#1c150e',
    skyBottom: '#0c0906',
    fogColor: 'rgba(234, 150, 62, 0.22)',
    particleColor: '#fdba74',
    rimLight: '#d97706',
    groundTop: '#292018',
    groundMid: '#1a140f',
    groundDeep: '#0c0907',
  },
};

export const PopupBiomeStage: React.FC<PopupBiomeStageProps> = ({ biome, dragX, dragY }) => {
  const palette = BIOME_PALETTES[biome] || BIOME_PALETTES.forest;
  const bgUrl = BIOME_URLS[biome] || BIOME_URLS.forest;

  // 5-plane parallax transforms driven by character swipe/drag
  const skyX = useTransform(dragX, [-220, 220], [10, -10]);
  const skyY = useTransform(dragY, [-220, 220], [6, -6]);

  const farX = useTransform(dragX, [-220, 220], [20, -20]);
  const farY = useTransform(dragY, [-220, 220], [10, -10]);

  const midX = useTransform(dragX, [-220, 220], [34, -34]);
  const midY = useTransform(dragY, [-220, 220], [16, -16]);

  const nearX = useTransform(dragX, [-220, 220], [50, -50]);
  const nearY = useTransform(dragY, [-220, 220], [22, -22]);

  return (
    <div
      data-testid={`popup-biome-stage-${biome}`}
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden select-none"
      style={{
        background: `linear-gradient(180deg, ${palette.skyTop} 0%, ${palette.skyMid} 58%, ${palette.skyBottom} 100%)`,
      }}
    >
      {/* Inline keyframe animations for 2.5D Pop-Up Book moving parts */}
      <style>{`
        @keyframes popupSwaySlow {
          0%, 100% { transform: rotate(-2.2deg); }
          50% { transform: rotate(2.4deg); }
        }
        @keyframes popupSwayReverse {
          0%, 100% { transform: rotate(2.5deg); }
          50% { transform: rotate(-2.2deg); }
        }
        @keyframes popupVineSwing {
          0%, 100% { transform: rotate(-4deg) skewX(-1.5deg); }
          50% { transform: rotate(4.5deg) skewX(1.5deg); }
        }
        @keyframes popupBob {
          0%, 100% { transform: translateY(0px) rotate(-1deg); }
          50% { transform: translateY(-7px) rotate(1.2deg); }
        }
        @keyframes popupLanternSwing {
          0%, 100% { transform: rotate(-6deg); }
          50% { transform: rotate(6deg); }
        }
        @keyframes popupTorchFlicker {
          0%, 100% { opacity: 0.85; transform: scale(0.96); }
          50% { opacity: 1; transform: scale(1.08); }
        }
        @keyframes popupMistDrift {
          0%, 100% { transform: translateX(-25px); opacity: 0.35; }
          50% { transform: translateX(25px); opacity: 0.65; }
        }
        @keyframes popupParticleFloat {
          0%, 100% { transform: translate(0px, 0px) scale(0.9); opacity: 0.3; }
          50% { transform: translate(12px, -22px) scale(1.25); opacity: 0.9; }
        }
        .popup-sway-slow {
          animation: popupSwaySlow 6.5s ease-in-out infinite;
          transform-box: fill-box;
          transform-origin: bottom center;
        }
        .popup-sway-reverse {
          animation: popupSwayReverse 7.2s ease-in-out infinite;
          transform-box: fill-box;
          transform-origin: bottom center;
        }
        .popup-vine-swing {
          animation: popupVineSwing 5.4s ease-in-out infinite;
          transform-box: fill-box;
          transform-origin: top center;
        }
        .popup-vine-swing-alt {
          animation: popupVineSwing 6.8s ease-in-out infinite reverse;
          transform-box: fill-box;
          transform-origin: top center;
        }
        .popup-bob {
          animation: popupBob 4.8s ease-in-out infinite;
          transform-box: fill-box;
          transform-origin: bottom center;
        }
        .popup-lantern {
          animation: popupLanternSwing 4.2s ease-in-out infinite;
          transform-box: fill-box;
          transform-origin: top center;
        }
        .popup-torch {
          animation: popupTorchFlicker 1.9s ease-in-out infinite;
          transform-box: fill-box;
          transform-origin: center;
        }
        .popup-mist {
          animation: popupMistDrift 11s ease-in-out infinite;
        }
      `}</style>

      {/* PLANE 0: Darkened Illustrated Biome Backdrop + Dramatic Center Stage Spotlight */}
      <motion.div
        style={{
          x: skyX,
          y: skyY,
          scale: 1.06,
          backgroundImage: `url('${bgUrl}')`,
          backgroundSize: 'cover',
          backgroundPosition: 'center 38%',
        }}
        className="absolute inset-0 opacity-45"
      />

      {/* Dark Theater Vignette + Central Stage Spotlight Cone */}
      <div
        className="absolute inset-0"
        style={{
          background: `
            radial-gradient(ellipse 46% 48% at 50% 42%, ${palette.fogColor} 0%, rgba(0,0,0,0.45) 62%, rgba(0,0,0,0.88) 100%),
            linear-gradient(180deg, rgba(0,0,0,0.68) 0%, rgba(0,0,0,0.12) 35%, rgba(0,0,0,0.28) 70%, rgba(0,0,0,0.92) 100%)
          `,
        }}
      />

      {/* PLANE 1: Far Horizon Pop-Up Cutouts & Drifting Atmospheric Mist */}
      <motion.div style={{ x: farX, y: farY }} className="absolute inset-0">
        <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
          <defs>
            <linearGradient id={`mistGrad-${biome}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={palette.rimLight} stopOpacity="0" />
              <stop offset="50%" stopColor={palette.rimLight} stopOpacity="0.22" />
              <stop offset="100%" stopColor={palette.skyBottom} stopOpacity="0.85" />
            </linearGradient>
            <radialGradient id={`moonGlow-${biome}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={palette.particleColor} stopOpacity="0.35" />
              <stop offset="55%" stopColor={palette.rimLight} stopOpacity="0.12" />
              <stop offset="100%" stopColor={palette.skyTop} stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Subtle Moon / Sun / Cavern Core Halo */}
          <circle cx="720" cy="250" r="240" fill={`url(#moonGlow-${biome})`} />

          {/* Far Horizon Silhouettes per Biome */}
          {biome === 'city' && (
            <g fill="#0c0a12" stroke="#050408" strokeWidth="3">
              {/* Distant Gothic Cathedral & Citadel Skyline */}
              <path d="M250 640 L250 310 L275 230 L300 310 L300 360 L355 360 L355 260 L390 155 L425 260 L425 640 Z" />
              <path d="M460 640 L460 350 L530 290 L600 350 L600 640 Z" />
              <path d="M840 640 L840 340 L900 280 L960 340 L960 640 Z" />
              <path d="M990 640 L990 270 L1025 165 L1060 270 L1060 340 L1120 340 L1150 240 L1180 340 L1180 640 Z" />
              {/* Distant Lit Cathedral Rose & Lancet Windows */}
              <circle cx="390" cy="295" r="16" fill="#f59e0b" opacity="0.65" className="popup-torch" />
              <rect x="382" y="330" width="16" height="36" rx="8" fill="#f59e0b" opacity="0.55" />
              <circle cx="1025" cy="300" r="15" fill="#f59e0b" opacity="0.65" className="popup-torch" />
              <rect x="515" y="370" width="12" height="28" rx="6" fill="#fbbf24" opacity="0.45" />
              <rect x="890" y="365" width="12" height="28" rx="6" fill="#fbbf24" opacity="0.45" />
            </g>
          )}

          {biome === 'town' && (
            <g fill="#120e0a" stroke="#070503" strokeWidth="3">
              {/* Distant Town Steep Gables, Windmill & Watchtower */}
              <path d="M230 640 L230 430 L305 345 L380 430 L380 640 Z" />
              <path d="M365 640 L365 450 L445 380 L525 450 L525 640 Z" />
              <path d="M915 640 L915 440 L995 365 L1075 440 L1075 640 Z" />
              <path d="M1060 640 L1060 390 L1135 315 L1210 390 L1210 640 Z" />
              {/* Warm Glowing Homestead Windows */}
              <rect x="288" y="450" width="16" height="22" rx="2" fill="#f97316" opacity="0.65" className="popup-torch" />
              <rect x="312" y="450" width="16" height="22" rx="2" fill="#f97316" opacity="0.65" className="popup-torch" />
              <rect x="980" y="455" width="18" height="22" rx="2" fill="#fb923c" opacity="0.6" />
              <rect x="1120" y="415" width="16" height="24" rx="2" fill="#fb923c" opacity="0.7" className="popup-torch" />
            </g>
          )}

          {biome === 'desert' && (
            <g>
              {/* Blood-Amber Setting Sun & Stepped Red-Rock Mesas */}
              <circle cx="720" cy="270" r="82" fill="#ea580c" opacity="0.28" className="popup-torch" />
              <path
                d="M160 640 L210 430 L350 430 L395 520 L550 520 L590 640 Z"
                fill="#231208"
                stroke="#0c0603"
                strokeWidth="3"
              />
              <path
                d="M860 640 L910 470 L1035 470 L1075 390 L1220 390 L1275 640 Z"
                fill="#231208"
                stroke="#0c0603"
                strokeWidth="3"
              />
            </g>
          )}

          {(biome === 'mountain' || biome === 'tundra') && (
            <g>
              {/* Jagged Snow-Capped Crags */}
              <path
                d="M120 640 L310 230 L460 450 L590 260 L740 520 L910 210 L1090 440 L1230 250 L1380 640 Z"
                fill={biome === 'tundra' ? '#0c1c30' : '#111824'}
                stroke="#05080e"
                strokeWidth="3.5"
              />
              {/* Snow Caps */}
              <path
                d="M310 230 L265 325 L310 305 L355 330 Z M590 260 L548 340 L590 325 L635 345 Z M910 210 L860 315 L910 290 L965 320 Z"
                fill="#cbd5e1"
                opacity="0.22"
              />
            </g>
          )}

          {/* Drifting Low Stage Mist Ribbon */}
          <g className="popup-mist">
            <ellipse cx="420" cy="605" rx="380" ry="48" fill={`url(#mistGrad-${biome})`} />
            <ellipse cx="1020" cy="615" rx="410" ry="52" fill={`url(#mistGrad-${biome})`} />
          </g>
        </svg>
      </motion.div>

      {/* PLANE 2: Mid-Stage Pop-Up Book Cutout Wings (Trees, Vines, Cacti, Rocks, Houses, Towers) */}
      <motion.div style={{ x: midX, y: midY }} className="absolute inset-0">
        <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
          {/* ================= FOREST BIOME ================= */}
          {biome === 'forest' && (
            <g stroke="#070c08" strokeLinecap="round" strokeLinejoin="round">
              {/* Left Pop-Up Gnarled Ancient Oak Wing */}
              <g className="popup-sway-slow">
                <path
                  d="M-40 740 C 30 620, 45 450, 35 240 C 65 200, 145 140, 260 95 L 180 0 L -60 0 Z"
                  fill="#0d1b11"
                  strokeWidth="4.5"
                />
                <path
                  d="M35 280 C 95 250, 175 195, 255 145 C 185 225, 115 290, 52 355 Z"
                  fill="#132618"
                  strokeWidth="4"
                />
                {/* Carved Bark Grain Lines */}
                <path d="M5 650 C 22 540, 25 420, 18 310" stroke="#1e3824" strokeWidth="3" fill="none" />
                <path d="M28 690 C 42 590, 40 490, 34 390" stroke="#1e3824" strokeWidth="2.5" fill="none" />
                {/* Layered Pop-Up Canopy Foliage Left */}
                <path
                  d="M-30 160 C 40 190, 130 175, 210 125 C 265 145, 330 120, 370 65 C 310 20, 180 -20, -30 -20 Z"
                  fill="#132a19"
                  strokeWidth="4"
                />
                <path
                  d="M20 115 C 95 145, 185 130, 255 82 C 305 95, 365 70, 395 25"
                  fill="none"
                  stroke="#274e2f"
                  strokeWidth="3"
                />
              </g>

              {/* Right Pop-Up Gnarled Ancient Oak Wing */}
              <g className="popup-sway-reverse">
                <path
                  d="M1480 740 C 1410 620, 1395 450, 1405 240 C 1375 200, 1295 140, 1180 95 L 1260 0 L 1500 0 Z"
                  fill="#0d1b11"
                  strokeWidth="4.5"
                />
                <path
                  d="M1405 280 C 1345 250, 1265 195, 1185 145 C 1255 225, 1325 290, 1388 355 Z"
                  fill="#132618"
                  strokeWidth="4"
                />
                <path d="M1435 650 C 1418 540, 1415 420, 1422 310" stroke="#1e3824" strokeWidth="3" fill="none" />
                {/* Layered Pop-Up Canopy Foliage Right */}
                <path
                  d="M1470 160 C 1400 190, 1310 175, 1230 125 C 1175 145, 1110 120, 1070 65 C 1130 20, 1260 -20, 1470 -20 Z"
                  fill="#132a19"
                  strokeWidth="4"
                />
              </g>

              {/* Swaying Hanging Jungle Vines & Lianas (Framing Left & Right, clear of center NPC) */}
              <g className="popup-vine-swing">
                <path d="M140 -10 C 125 110, 165 230, 135 360" fill="none" stroke="#1b3b22" strokeWidth="6" />
                <path d="M140 -10 C 125 110, 165 230, 135 360" fill="none" stroke="#070c08" strokeWidth="2" />
                <path d="M135 120 C 105 110, 95 135, 132 142 Z" fill="#2d5a36" strokeWidth="2.5" />
                <path d="M148 185 C 180 175, 188 200, 146 208 Z" fill="#366b40" strokeWidth="2.5" />
                <path d="M142 255 C 110 248, 102 272, 140 278 Z" fill="#2d5a36" strokeWidth="2.5" />
                <path d="M138 315 C 168 308, 175 332, 136 338 Z" fill="#366b40" strokeWidth="2.5" />
              </g>

              <g className="popup-vine-swing-alt">
                <path d="M270 -10 C 255 85, 285 170, 260 265" fill="none" stroke="#16301c" strokeWidth="5" />
                <path d="M265 110 C 238 102, 232 125, 264 130 Z" fill="#274e2f" strokeWidth="2.5" />
                <path d="M272 175 C 300 168, 305 190, 270 196 Z" fill="#366b40" strokeWidth="2.5" />
              </g>

              <g className="popup-vine-swing-alt">
                <path d="M1300 -10 C 1315 115, 1275 235, 1305 365" fill="none" stroke="#1b3b22" strokeWidth="6" />
                <path d="M1302 125 C 1332 115, 1340 140, 1304 148 Z" fill="#2d5a36" strokeWidth="2.5" />
                <path d="M1292 195 C 1260 185, 1252 210, 1294 218 Z" fill="#366b40" strokeWidth="2.5" />
                <path d="M1298 265 C 1330 258, 1338 282, 1300 288 Z" fill="#2d5a36" strokeWidth="2.5" />
              </g>

              <g className="popup-vine-swing">
                <path d="M1170 -10 C 1185 85, 1155 170, 1180 260" fill="none" stroke="#16301c" strokeWidth="5" />
                <path d="M1175 115 C 1202 108, 1208 130, 1176 136 Z" fill="#274e2f" strokeWidth="2.5" />
                <path d="M1168 180 C 1140 172, 1135 195, 1170 202 Z" fill="#366b40" strokeWidth="2.5" />
              </g>

              {/* High Canopy Arching Vine (High above NPC & Upward Button) */}
              <g className="popup-vine-swing">
                <path d="M210 25 Q 720 135 1230 25" fill="none" stroke="#112215" strokeWidth="7" />
                <path d="M460 72 C 445 98, 468 108, 478 76 Z" fill="#274e2f" strokeWidth="2.5" />
                <path d="M720 92 C 708 120, 732 125, 736 92 Z" fill="#366b40" strokeWidth="2.5" />
                <path d="M980 72 C 995 98, 972 108, 962 76 Z" fill="#274e2f" strokeWidth="2.5" />
              </g>

              {/* Swaying Multi-Frond Jungle Ferns & Faceted Mossy Boulders */}
              <g className="popup-bob">
                {/* Left Fern Cluster */}
                <path d="M170 695 C 145 610, 110 555, 70 520 C 125 545, 165 595, 195 690 Z" fill="#1e3f24" strokeWidth="3.5" />
                <path d="M195 695 C 195 600, 225 535, 275 495 C 245 555, 225 615, 220 695 Z" fill="#285230" strokeWidth="3.5" />
                <path d="M215 695 C 245 625, 290 580, 340 560 C 295 605, 260 645, 240 695 Z" fill="#1e3f24" strokeWidth="3.5" />
                {/* Left Faceted Mossy Boulder */}
                <path d="M20 710 L 55 605 L 145 585 L 225 625 L 255 710 Z" fill="#262c28" strokeWidth="4" />
                <path d="M55 605 L 145 585 L 175 635 L 85 650 Z" fill="#333c36" strokeWidth="3" />
                <path d="M50 610 C 85 590, 145 585, 195 610 C 155 622, 95 625, 50 610 Z" fill="#2d5a36" strokeWidth="3" />
              </g>

              <g className="popup-sway-reverse">
                {/* Right Fern Cluster */}
                <path d="M1270 695 C 1295 610, 1330 555, 1370 520 C 1315 545, 1275 595, 1245 690 Z" fill="#1e3f24" strokeWidth="3.5" />
                <path d="M1245 695 C 1245 600, 1215 535, 1165 495 C 1195 555, 1215 615, 1220 695 Z" fill="#285230" strokeWidth="3.5" />
                <path d="M1225 695 C 1195 625, 1150 580, 1100 560 C 1145 605, 1180 645, 1200 695 Z" fill="#1e3f24" strokeWidth="3.5" />
                {/* Right Faceted Mossy Boulder */}
                <path d="M1185 710 L 1215 625 L 1295 585 L 1385 605 L 1420 710 Z" fill="#262c28" strokeWidth="4" />
                <path d="M1295 585 L 1385 605 L 1355 650 L 1265 635 Z" fill="#333c36" strokeWidth="3" />
                <path d="M1245 610 C 1295 585, 1355 590, 1390 610 C 1345 625, 1285 622, 1245 610 Z" fill="#2d5a36" strokeWidth="3" />
              </g>
            </g>
          )}

          {/* ================= DESERT BIOME ================= */}
          {biome === 'desert' && (
            <g stroke="#120804" strokeLinecap="round" strokeLinejoin="round">
              {/* Left Pop-Up Saguaro Cactus & Sandstone Crags */}
              <g className="popup-sway-slow">
                {/* Main Saguaro Trunk */}
                <path
                  d="M135 700 L 135 330 C 135 295, 185 295, 185 330 L 185 700 Z"
                  fill="#244426"
                  strokeWidth="4.5"
                />
                {/* Left Arm */}
                <path
                  d="M135 480 L 82 480 C 60 480, 52 462, 52 435 L 52 365 C 52 340, 88 340, 88 365 L 88 442 L 135 442 Z"
                  fill="#244426"
                  strokeWidth="4"
                />
                {/* Right Arm */}
                <path
                  d="M185 430 L 232 430 C 254 430, 262 412, 262 385 L 262 335 C 262 310, 226 310, 226 335 L 226 392 L 185 392 Z"
                  fill="#2d5430"
                  strokeWidth="4"
                />
                {/* Cactus Pleat Ribs */}
                <path d="M152 680 L 152 320 M168 680 L 168 320" stroke="#366339" strokeWidth="2.5" />
                {/* Desert Cactus Flower */}
                <circle cx="160" cy="302" r="9" fill="#f59e0b" strokeWidth="2.5" />
              </g>

              {/* Left Red-Rock Canyon Boulders & Prickly Pear */}
              <g className="popup-bob">
                <path d="M-20 715 L 35 575 L 135 555 L 235 615 L 275 715 Z" fill="#452310" strokeWidth="4.5" />
                <path d="M35 575 L 135 555 L 175 620 L 65 635 Z" fill="#5c2f16" strokeWidth="3.5" />
                {/* Prickly Pear Pads */}
                <ellipse cx="255" cy="645" rx="26" ry="34" transform="rotate(18 255 645)" fill="#2d5430" strokeWidth="3.5" />
                <ellipse cx="285" cy="615" rx="20" ry="26" transform="rotate(35 285 615)" fill="#366339" strokeWidth="3.5" />
              </g>

              {/* Right Pop-Up Saguaro Cactus & Sandstone Crags */}
              <g className="popup-sway-reverse">
                <path
                  d="M1255 700 L 1255 350 C 1255 315, 1305 315, 1305 350 L 1305 700 Z"
                  fill="#244426"
                  strokeWidth="4.5"
                />
                <path
                  d="M1255 455 L 1205 455 C 1185 455, 1175 438, 1175 410 L 1175 345 C 1175 320, 1210 320, 1210 345 L 1210 418 L 1255 418 Z"
                  fill="#2d5430"
                  strokeWidth="4"
                />
                <path
                  d="M1305 505 L 1352 505 C 1372 505, 1382 488, 1382 460 L 1382 395 C 1382 370, 1346 370, 1346 395 L 1346 468 L 1305 468 Z"
                  fill="#244426"
                  strokeWidth="4"
                />
                <path d="M1272 680 L 1272 340 M1288 680 L 1288 340" stroke="#366339" strokeWidth="2.5" />
              </g>

              {/* Right Red-Rock Canyon Boulders */}
              <g className="popup-bob">
                <path d="M1165 715 L 1205 610 L 1310 560 L 1405 585 L 1460 715 Z" fill="#452310" strokeWidth="4.5" />
                <path d="M1205 610 L 1310 560 L 1345 625 L 1235 645 Z" fill="#5c2f16" strokeWidth="3.5" />
              </g>
            </g>
          )}

          {/* ================= MOUNTAIN BIOME ================= */}
          {biome === 'mountain' && (
            <g stroke="#06090e" strokeLinecap="round" strokeLinejoin="round">
              {/* Left Swaying Alpine Pine & Slate Crag */}
              <g className="popup-sway-slow">
                <path d="M130 700 L 130 260 L 160 260 L 160 700 Z" fill="#1e1510" strokeWidth="4" />
                <path d="M35 520 L 145 360 L 255 520 Z" fill="#132820" strokeWidth="4" />
                <path d="M50 420 L 145 270 L 240 420 Z" fill="#19352a" strokeWidth="4" />
                <path d="M70 325 L 145 190 L 220 325 Z" fill="#204235" strokeWidth="4" />
              </g>
              <g className="popup-bob">
                <path d="M-30 715 L 40 530 L 165 495 L 270 610 L 310 715 Z" fill="#1e293b" strokeWidth="4.5" />
                <path d="M40 530 L 165 495 L 210 585 L 85 605 Z" fill="#334155" strokeWidth="3.5" />
              </g>

              {/* Right Swaying Alpine Pine & Slate Crag */}
              <g className="popup-sway-reverse">
                <path d="M1280 700 L 1280 270 L 1310 270 L 1310 700 Z" fill="#1e1510" strokeWidth="4" />
                <path d="M1185 530 L 1295 370 L 1405 530 Z" fill="#132820" strokeWidth="4" />
                <path d="M1200 430 L 1295 280 L 1390 430 Z" fill="#19352a" strokeWidth="4" />
                <path d="M1220 335 L 1295 200 L 1370 335 Z" fill="#204235" strokeWidth="4" />
              </g>
              <g className="popup-bob">
                <path d="M1130 715 L 1175 605 L 1280 500 L 1400 535 L 1470 715 Z" fill="#1e293b" strokeWidth="4.5" />
                <path d="M1175 605 L 1280 500 L 1335 585 L 1220 625 Z" fill="#334155" strokeWidth="3.5" />
              </g>
            </g>
          )}

          {/* ================= DUNGEON BIOME ================= */}
          {biome === 'dungeon' && (
            <g stroke="#050407" strokeLinecap="round" strokeLinejoin="round">
              {/* Left & Right Timber Mine Shoring Pillars & Stone Arches */}
              <rect x="35" y="60" width="68" height="650" fill="#231710" strokeWidth="4.5" />
              <rect x="1337" y="60" width="68" height="650" fill="#231710" strokeWidth="4.5" />
              <path d="M35 160 L 240 60 L 290 60 L 103 215 Z" fill="#2e1f16" strokeWidth="4" />
              <path d="M1405 160 L 1200 60 L 1150 60 L 1337 215 Z" fill="#2e1f16" strokeWidth="4" />

              {/* Overhead Jagged Cavern Stalactites */}
              <path
                d="M100 0 L 145 195 L 195 0 L 250 140 L 295 0 M1145 0 L 1190 145 L 1245 0 L 1295 195 L 1340 0"
                fill="#1c1917"
                strokeWidth="4"
              />

              {/* Swinging Iron Chains & Hanging Cages */}
              <g className="popup-lantern">
                <line x1="215" y1="0" x2="215" y2="275" stroke="#57534e" strokeWidth="6" strokeDasharray="12 6" />
                <circle cx="215" cy="290" r="16" fill="none" stroke="#78716c" strokeWidth="5" />
              </g>
              <g className="popup-vine-swing-alt">
                <line x1="1225" y1="0" x2="1225" y2="265" stroke="#57534e" strokeWidth="6" strokeDasharray="12 6" />
                <circle cx="1225" cy="280" r="16" fill="none" stroke="#78716c" strokeWidth="5" />
              </g>

              {/* Flickering Wall Torches Left & Right */}
              <path d="M103 390 L 148 365 L 158 375 L 103 410 Z" fill="#44403c" strokeWidth="3" />
              <g className="popup-torch">
                <circle cx="160" cy="342" r="44" fill="#f97316" opacity="0.28" stroke="none" />
                <path d="M142 365 C 138 330, 158 310, 162 292 C 175 315, 182 340, 166 365 Z" fill="#f97316" strokeWidth="2.5" />
                <path d="M149 362 C 148 342, 158 328, 161 315 C 168 330, 170 345, 162 362 Z" fill="#fde047" stroke="none" />
              </g>

              <path d="M1337 390 L 1292 365 L 1282 375 L 1337 410 Z" fill="#44403c" strokeWidth="3" />
              <g className="popup-torch">
                <circle cx="1280" cy="342" r="44" fill="#f97316" opacity="0.28" stroke="none" />
                <path d="M1298 365 C 1302 330, 1282 310, 1278 292 C 1265 315, 1258 340, 1274 365 Z" fill="#f97316" strokeWidth="2.5" />
                <path d="M1291 362 C 1292 342, 1282 328, 1279 315 C 1272 330, 1270 345, 1278 362 Z" fill="#fde047" stroke="none" />
              </g>

              {/* Pop-Up Glowing Crystal Cluster & Ore Cart */}
              <g className="popup-bob">
                <path d="M65 705 L 95 585 L 130 605 L 155 555 L 190 615 L 220 705 Z" fill="#7c3aed" strokeWidth="4" />
                <path d="M95 585 L 130 605 L 115 695 L 75 695 Z" fill="#a78bfa" opacity="0.55" />
                <path d="M1190 615 L 1345 615 L 1325 695 L 1210 695 Z" fill="#292524" strokeWidth="4.5" />
                <circle cx="1230" cy="698" r="20" fill="#44403c" strokeWidth="4" />
                <circle cx="1305" cy="698" r="20" fill="#44403c" strokeWidth="4" />
              </g>
            </g>
          )}

          {/* ================= SWAMP BIOME ================= */}
          {biome === 'swamp' && (
            <g stroke="#040806" strokeLinecap="round" strokeLinejoin="round">
              {/* Twisted Bog Cypress Trunks & Spanish Moss Curtains */}
              <g className="popup-sway-slow">
                <path
                  d="M-30 730 C 45 610, 65 440, 50 220 L 185 0 L -50 0 Z"
                  fill="#0b1914"
                  strokeWidth="4.5"
                />
                <path
                  d="M1470 730 C 1395 610, 1375 440, 1390 220 L 1255 0 L 1490 0 Z"
                  fill="#0b1914"
                  strokeWidth="4.5"
                />
              </g>
              {/* Swaying Weeping Spanish Moss */}
              <g className="popup-vine-swing">
                <path
                  d="M115 0 C 102 95, 135 190, 112 295 C 135 215, 155 115, 148 0 Z"
                  fill="#1f3f31"
                  strokeWidth="3"
                />
                <path
                  d="M205 0 C 195 75, 220 155, 202 240 C 222 175, 238 95, 232 0 Z"
                  fill="#28523f"
                  strokeWidth="3"
                />
                <path
                  d="M1325 0 C 1338 95, 1305 190, 1328 295 C 1305 215, 1285 115, 1292 0 Z"
                  fill="#1f3f31"
                  strokeWidth="3"
                />
                <path
                  d="M1235 0 C 1245 75, 1220 155, 1238 240 C 1218 175, 1202 95, 1208 0 Z"
                  fill="#28523f"
                  strokeWidth="3"
                />
              </g>
              {/* Cattails & Bog Mushrooms */}
              <g className="popup-bob">
                <line x1="175" y1="705" x2="195" y2="510" stroke="#1f3f31" strokeWidth="4.5" />
                <rect x="186" y="520" width="14" height="44" rx="7" transform="rotate(6 193 542)" fill="#3e2723" strokeWidth="3" />
                <line x1="220" y1="705" x2="245" y2="540" stroke="#1f3f31" strokeWidth="4.5" />
                <rect x="235" y="550" width="14" height="40" rx="7" transform="rotate(8 242 570)" fill="#3e2723" strokeWidth="3" />

                <line x1="1265" y1="705" x2="1245" y2="515" stroke="#1f3f31" strokeWidth="4.5" />
                <rect x="1240" y="525" width="14" height="44" rx="7" transform="rotate(-6 1247 547)" fill="#3e2723" strokeWidth="3" />
              </g>
            </g>
          )}

          {/* ================= TUNDRA BIOME ================= */}
          {biome === 'tundra' && (
            <g stroke="#050b14" strokeLinecap="round" strokeLinejoin="round">
              {/* Overhead Glittering Ice Stalactites */}
              <path
                d="M80 0 L 115 155 L 150 0 L 185 110 L 215 0 M1225 0 L 1255 115 L 1290 0 L 1325 160 L 1360 0"
                fill="#38bdf8"
                opacity="0.48"
                strokeWidth="3.5"
              />
              {/* Snow-Laden Pines & Glowing Frost Crystals */}
              <g className="popup-sway-slow">
                <path d="M35 540 L 145 360 L 255 540 Z" fill="#162e47" strokeWidth="4" />
                <path d="M55 425 L 145 265 L 235 425 Z" fill="#1e3f61" strokeWidth="4" />
                <path d="M145 265 L 105 335 L 145 320 L 185 335 Z" fill="#e0f2fe" opacity="0.65" />
              </g>
              <g className="popup-sway-reverse">
                <path d="M1185 540 L 1295 360 L 1405 540 Z" fill="#162e47" strokeWidth="4" />
                <path d="M1205 425 L 1295 265 L 1385 425 Z" fill="#1e3f61" strokeWidth="4" />
                <path d="M1295 265 L 1255 335 L 1295 320 L 1335 335 Z" fill="#e0f2fe" opacity="0.65" />
              </g>
              <g className="popup-bob">
                <path d="M55 710 L 95 550 L 145 595 L 185 520 L 230 710 Z" fill="#0284c7" opacity="0.72" strokeWidth="4" />
                <path d="M1210 710 L 1255 520 L 1295 595 L 1345 550 L 1385 710 Z" fill="#0284c7" opacity="0.72" strokeWidth="4" />
              </g>
            </g>
          )}

          {/* ================= CITY BIOME (Highhaven / Eldoria) ================= */}
          {biome === 'city' && (
            <g stroke="#07060a" strokeLinecap="round" strokeLinejoin="round">
              {/* Left Pop-Up Gothic Stone Guildhall & Battlement Archway */}
              <g className="popup-sway-slow">
                <path
                  d="M-30 720 L -30 120 L 155 45 L 275 145 L 275 720 Z"
                  fill="#181522"
                  strokeWidth="4.5"
                />
                {/* Steep Slate Roof & Turret */}
                <path d="M-40 130 L 155 25 L 305 155 L 265 165 L 155 68 L -30 165 Z" fill="#262136" strokeWidth="4" />
                {/* Stone Quoins & Mullioned Arch Windows */}
                <rect x="65" y="195" width="44" height="78" rx="22" fill="#f59e0b" opacity="0.78" strokeWidth="3.5" className="popup-torch" />
                <line x1="87" y1="195" x2="87" y2="273" stroke="#181522" strokeWidth="3" />
                <line x1="65" y1="234" x2="109" y2="234" stroke="#181522" strokeWidth="3" />

                <rect x="145" y="195" width="44" height="78" rx="22" fill="#f59e0b" opacity="0.72" strokeWidth="3.5" />
                <line x1="167" y1="195" x2="167" y2="273" stroke="#181522" strokeWidth="3" />
                <line x1="145" y1="234" x2="189" y2="234" stroke="#181522" strokeWidth="3" />

                {/* Hanging Royal Crimson & Gold Heraldic Banner Left */}
                <g className="popup-vine-swing">
                  <line x1="195" y1="305" x2="310" y2="305" stroke="#78716c" strokeWidth="5" />
                  <path
                    d="M215 305 L 295 305 L 295 475 L 255 440 L 215 475 Z"
                    fill="#991b1b"
                    strokeWidth="3.5"
                  />
                  <path d="M235 335 L 275 335 L 255 395 Z" fill="#fbbf24" strokeWidth="2" />
                </g>
              </g>

              {/* Right Pop-Up Gothic Stone Guildhall & Battlement Archway */}
              <g className="popup-sway-reverse">
                <path
                  d="M1470 720 L 1470 120 L 1285 45 L 1165 145 L 1165 720 Z"
                  fill="#181522"
                  strokeWidth="4.5"
                />
                <path d="M1480 130 L 1285 25 L 1135 155 L 1175 165 L 1285 68 L 1470 165 Z" fill="#262136" strokeWidth="4" />
                <rect x="1250" y="195" width="44" height="78" rx="22" fill="#f59e0b" opacity="0.75" strokeWidth="3.5" />
                <line x1="1272" y1="195" x2="1272" y2="273" stroke="#181522" strokeWidth="3" />
                <rect x="1330" y="195" width="44" height="78" rx="22" fill="#f59e0b" opacity="0.82" strokeWidth="3.5" className="popup-torch" />
                <line x1="1352" y1="195" x2="1352" y2="273" stroke="#181522" strokeWidth="3" />

                {/* Hanging Royal Crimson & Gold Heraldic Banner Right */}
                <g className="popup-vine-swing-alt">
                  <line x1="1130" y1="305" x2="1245" y2="305" stroke="#78716c" strokeWidth="5" />
                  <path
                    d="M1145 305 L 1225 305 L 1225 475 L 1185 440 L 1145 475 Z"
                    fill="#991b1b"
                    strokeWidth="3.5"
                  />
                  <path d="M1165 335 L 1205 335 L 1185 395 Z" fill="#fbbf24" strokeWidth="2" />
                </g>
              </g>

              {/* Wrought-Iron Streetlamps & Flickering Lanterns */}
              <g className="popup-bob">
                <line x1="315" y1="705" x2="315" y2="430" stroke="#27272a" strokeWidth="8" />
                <path d="M315 445 Q 355 425 365 450" fill="none" stroke="#3f3f46" strokeWidth="5" />
                <g className="popup-lantern">
                  <circle cx="365" cy="472" r="28" fill="#fbbf24" opacity="0.28" stroke="none" />
                  <polygon points="353,455 377,455 373,486 357,486" fill="#fef08a" strokeWidth="3" />
                </g>

                <line x1="1125" y1="705" x2="1125" y2="430" stroke="#27272a" strokeWidth="8" />
                <path d="M1125 445 Q 1085 425 1075 450" fill="none" stroke="#3f3f46" strokeWidth="5" />
                <g className="popup-lantern">
                  <circle cx="1075" cy="472" r="28" fill="#fbbf24" opacity="0.28" stroke="none" />
                  <polygon points="1063,455 1087,455 1083,486 1067,486" fill="#fef08a" strokeWidth="3" />
                </g>
              </g>
            </g>
          )}

          {/* ================= TOWN BIOME (Oakhaven / Millbrook) ================= */}
          {biome === 'town' && (
            <g stroke="#090604" strokeLinecap="round" strokeLinejoin="round">
              {/* Left Half-Timbered Tavern & Swinging Iron Signboard */}
              <g className="popup-sway-slow">
                <path d="M-30 715 L -30 175 L 165 65 L 295 190 L 295 715 Z" fill="#231912" strokeWidth="4.5" />
                {/* Overhanging Gable Roof */}
                <path d="M-40 190 L 165 45 L 325 200 L 290 212 L 165 88 L -30 215 Z" fill="#3b2618" strokeWidth="4.5" />
                {/* Timber Cross-Beams */}
                <line x1="15" y1="210" x2="285" y2="210" stroke="#120c07" strokeWidth="6" />
                <line x1="165" y1="88" x2="165" y2="715" stroke="#120c07" strokeWidth="6" />
                <line x1="15" y1="360" x2="285" y2="360" stroke="#120c07" strokeWidth="6" />
                {/* Warm Mullioned Tavern Windows */}
                <rect x="65" y="240" width="65" height="65" rx="4" fill="#fb923c" opacity="0.82" strokeWidth="3.5" className="popup-torch" />
                <line x1="97" y1="240" x2="97" y2="305" stroke="#231912" strokeWidth="3" />
                <line x1="65" y1="272" x2="130" y2="272" stroke="#231912" strokeWidth="3" />

                {/* Swinging Wooden Tavern Sign ("The Prancing Tankard") */}
                <line x1="295" y1="275" x2="405" y2="275" stroke="#44403c" strokeWidth="6" />
                <g className="popup-lantern">
                  <line x1="325" y1="275" x2="325" y2="305" stroke="#78716c" strokeWidth="3.5" />
                  <line x1="385" y1="275" x2="385" y2="305" stroke="#78716c" strokeWidth="3.5" />
                  <rect x="308" y="305" width="94" height="64" rx="8" fill="#5c3a21" strokeWidth="4" />
                  <rect x="342" y="320" width="24" height="32" rx="3" fill="#fbbf24" strokeWidth="2.5" />
                </g>
              </g>

              {/* Right Market Stall Awning & Half-Timbered Apothecary */}
              <g className="popup-sway-reverse">
                <path d="M1470 715 L 1470 185 L 1275 75 L 1145 195 L 1145 715 Z" fill="#231912" strokeWidth="4.5" />
                <path d="M1480 195 L 1275 55 L 1115 205 L 1150 218 L 1275 95 L 1470 220 Z" fill="#3b2618" strokeWidth="4.5" />
                <rect x="1225" y="245" width="65" height="65" rx="4" fill="#fb923c" opacity="0.78" strokeWidth="3.5" />
                <line x1="1257" y1="245" x2="1257" y2="310" stroke="#231912" strokeWidth="3" />
                <line x1="1225" y1="277" x2="1290" y2="277" stroke="#231912" strokeWidth="3" />

                {/* Striped Market Stall Awning */}
                <path d="M1145 415 L 1045 465 L 1145 475 Z" fill="#b91c1c" strokeWidth="3.5" />
                <path d="M1145 435 L 1065 475 L 1145 485 Z" fill="#f59e0b" strokeWidth="3.5" />
              </g>

              {/* Stacked Wooden Ale Barrels & Wagon Wheel */}
              <g className="popup-bob">
                <ellipse cx="265" cy="655" rx="38" ry="48" fill="#4a2e1b" strokeWidth="4" />
                <line x1="229" y1="640" x2="301" y2="640" stroke="#27272a" strokeWidth="4" />
                <line x1="229" y1="670" x2="301" y2="670" stroke="#27272a" strokeWidth="4" />

                <circle cx="1145" cy="660" r="44" fill="none" stroke="#4a2e1b" strokeWidth="8" />
                <circle cx="1145" cy="660" r="10" fill="#27272a" strokeWidth="3" />
                <line x1="1101" y1="660" x2="1189" y2="660" stroke="#4a2e1b" strokeWidth="4" />
                <line x1="1145" y1="616" x2="1145" y2="704" stroke="#4a2e1b" strokeWidth="4" />
              </g>
            </g>
          )}
        </svg>
      </motion.div>

      {/* PLANE 3: Foreground Pop-Up Stage Terrace, Grass/Cobblestones & Gnarled Roots */}
      <motion.div style={{ x: nearX, y: nearY }} className="absolute inset-0">
        <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
          {/* Upper Stage Terrace Lip */}
          <path
            d="M-120 690 Q 360 662 720 672 Q 1080 682 1560 688 L 1560 930 L -120 930 Z"
            fill={palette.groundTop}
            stroke="#060504"
            strokeWidth="5"
          />

          {/* Biome-Specific Terrace Surface Details */}
          {(biome === 'forest' || biome === 'swamp') && (
            <g stroke="#060806" strokeWidth="3" fill={biome === 'swamp' ? '#19332b' : '#203b24'}>
              {/* Tufted Pop-Up Grass Blades Along the Stage Edge */}
              <path d="M120 688 L 135 650 L 150 686 L 168 645 L 182 686 Z" />
              <path d="M380 676 L 395 642 L 410 676 L 428 648 L 440 676 Z" />
              <path d="M680 672 L 692 644 L 708 672 L 722 640 L 736 672 Z" />
              <path d="M980 680 L 995 648 L 1012 680 L 1028 645 L 1042 680 Z" />
              <path d="M1240 685 L 1255 648 L 1272 685 L 1288 652 L 1304 685 Z" />
            </g>
          )}

          {(biome === 'city' || biome === 'town') && (
            <g fill={biome === 'city' ? '#322e3a' : '#382c20'} stroke="#090807" strokeWidth="3">
              {/* Arched Cobblestone Pavers Along the Stage Terrace */}
              <rect x="240" y="688" width="68" height="22" rx="8" />
              <rect x="322" y="685" width="74" height="22" rx="8" />
              <rect x="410" y="682" width="64" height="22" rx="8" />
              <rect x="520" y="680" width="78" height="22" rx="8" />
              <rect x="615" y="678" width="70" height="22" rx="8" />
              <rect x="705" y="680" width="76" height="22" rx="8" />
              <rect x="800" y="682" width="68" height="22" rx="8" />
              <rect x="890" y="685" width="74" height="22" rx="8" />
              <rect x="985" y="688" width="66" height="22" rx="8" />
              <rect x="1075" y="690" width="72" height="22" rx="8" />
            </g>
          )}

          {/* Mid-Earth Cross-Section Cutout Ledge */}
          <path
            d="M-120 742 Q 380 715 720 732 Q 1060 748 1560 736 L 1560 930 L -120 930 Z"
            fill={palette.groundMid}
            stroke="#050403"
            strokeWidth="5"
          />

          {/* Intertwined Pop-Up Book Roots & Subterranean Stones Across the Ledge */}
          <path
            d="M-60 755 C 180 720, 340 795, 560 748 C 740 715, 920 790, 1140 745 C 1290 715, 1410 765, 1520 745"
            fill="none"
            stroke="#271c15"
            strokeWidth="9"
            strokeLinecap="round"
          />
          <path
            d="M40 805 C 260 765, 470 835, 720 785 C 970 735, 1180 825, 1410 780"
            fill="none"
            stroke="#1c140f"
            strokeWidth="7"
            strokeLinecap="round"
          />

          {/* Deepest Foreground Stage Apron */}
          <path
            d="M-120 825 Q 720 790 1560 825 L 1560 940 L -120 940 Z"
            fill={palette.groundDeep}
            stroke="#030202"
            strokeWidth="5"
          />
        </svg>
      </motion.div>

      {/* PLANE 4: Floating Ambient Biome Particles (Fireflies, Embers, Snow, Spores, Sand) */}
      <div className="absolute inset-0 overflow-hidden">
        {[
          { left: '16%', top: '26%', size: 6, delay: '0s', duration: '5.5s' },
          { left: '28%', top: '44%', size: 5, delay: '1.1s', duration: '6.8s' },
          { left: '39%', top: '22%', size: 7, delay: '2.3s', duration: '5.9s' },
          { left: '62%', top: '25%', size: 6, delay: '0.7s', duration: '6.4s' },
          { left: '74%', top: '42%', size: 5, delay: '1.8s', duration: '5.2s' },
          { left: '84%', top: '28%', size: 7, delay: '2.9s', duration: '7.1s' },
          { left: '22%', top: '62%', size: 5, delay: '1.4s', duration: '6.1s' },
          { left: '78%', top: '60%', size: 6, delay: '0.4s', duration: '6.6s' },
        ].map((p, idx) => (
          <span
            key={idx}
            style={{
              left: p.left,
              top: p.top,
              width: `${p.size}px`,
              height: `${p.size}px`,
              backgroundColor: palette.particleColor,
              boxShadow: `0 0 10px ${palette.particleColor}`,
              animation: `popupParticleFloat ${p.duration} ease-in-out ${p.delay} infinite`,
            }}
            className="absolute rounded-full"
          />
        ))}
      </div>
    </div>
  );
};
