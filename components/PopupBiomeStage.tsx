import React from 'react';
import { motion, MotionValue, useTransform } from 'framer-motion';
import { assetService, BiomeType } from '../services/assetService';
import {
  CustomBackgroundAsset,
  EnvironmentTheme,
  EnvironmentThemeId,
} from '../types';
import { BackgroundParticleStyle } from '../static/backgroundData';

export interface PopupBiomeStageProps {
  biome?: BiomeType;
  environmentTheme?: EnvironmentThemeId;
  backgroundImage?: string;
  locationName?: string;
  customBackgrounds?: CustomBackgroundAsset[];
  environmentThemes?: Record<EnvironmentThemeId, EnvironmentTheme>;
  dragX: MotionValue<number>;
  dragY: MotionValue<number>;
}

interface AmbientMote {
  left: string;
  top: string;
  size: number;
  duration: number;
  delay: number;
}

const AMBIENT_MOTES: AmbientMote[] = [
  { left: '12%', top: '26%', size: 3, duration: 7.2, delay: 0.2 },
  { left: '24%', top: '62%', size: 4, duration: 8.5, delay: 1.1 },
  { left: '38%', top: '34%', size: 3, duration: 6.8, delay: 2.0 },
  { left: '54%', top: '70%', size: 3, duration: 9.0, delay: 0.6 },
  { left: '68%', top: '28%', size: 4, duration: 7.6, delay: 1.7 },
  { left: '82%', top: '54%', size: 3, duration: 8.1, delay: 2.6 },
  { left: '90%', top: '38%', size: 3, duration: 6.4, delay: 0.9 },
];

const getMoteAnimationName = (style: BackgroundParticleStyle): string => {
  switch (style) {
    case 'snow':
      return 'stageSnowFall';
    case 'embers':
      return 'stageEmberRise';
    case 'mist':
    case 'dust':
    case 'fireflies':
    default:
      return 'stageFloat';
  }
};

export const PopupBiomeStage: React.FC<PopupBiomeStageProps> = ({
  biome,
  environmentTheme,
  backgroundImage,
  locationName = '',
  customBackgrounds,
  environmentThemes,
  dragX,
  dragY,
}) => {
  const stage = assetService.resolveStageBackground(
    backgroundImage || (!environmentTheme && biome ? `bg_${biome}.jpg` : ''),
    locationName,
    customBackgrounds,
    environmentTheme,
    environmentThemes
  );

  // Subtle compositor parallax driven by card drag / combat choreography
  const backdropX = useTransform(dragX, [-220, 220], [16, -16]);
  const backdropY = useTransform(dragY, [-220, 220], [10, -10]);
  const showAmbientMotes = stage.mode === 'template' && stage.particles !== 'none';

  return (
    <div
      data-testid={`popup-biome-stage-${stage.mode === 'custom' ? 'custom' : stage.templateId}`}
      data-background-mode={stage.mode}
      className="absolute inset-0 z-0 pointer-events-none overflow-hidden select-none"
      style={{
        background: `linear-gradient(180deg, ${stage.skyColor} 0%, ${stage.groundColor} 100%)`,
      }}
    >
      <style>{`
        @keyframes stageFloat {
          0%, 100% { transform: translate3d(0px, 0px, 0) scale(0.9); opacity: 0.25; }
          50% { transform: translate3d(10px, -18px, 0) scale(1.2); opacity: 0.72; }
        }
        @keyframes stageEmberRise {
          0% { transform: translate3d(0px, 14px, 0) scale(0.85); opacity: 0.15; }
          50% { transform: translate3d(-8px, -14px, 0) scale(1.15); opacity: 0.75; }
          100% { transform: translate3d(6px, -34px, 0) scale(0.75); opacity: 0.1; }
        }
        @keyframes stageSnowFall {
          0% { transform: translate3d(-6px, -18px, 0); opacity: 0.2; }
          50% { transform: translate3d(8px, 8px, 0); opacity: 0.7; }
          100% { transform: translate3d(-4px, 30px, 0); opacity: 0.15; }
        }
      `}</style>

      {/* Main Pixel Art Backdrop (Template or Modder Custom Image) */}
      <motion.div
        style={{
          x: backdropX,
          y: backdropY,
          scale: 1.06,
        }}
        className="absolute inset-0 will-change-transform"
      >
        <img
          src={stage.imageUrl}
          alt={stage.label}
          draggable={false}
          className={`w-full h-full object-cover object-center ${
            stage.mode === 'custom' ? 'opacity-85' : 'opacity-78'
          }`}
        />
      </motion.div>

      {/* Subtle 16-Bit Scanline Texture */}
      <div className="absolute inset-0 pixel-scanlines opacity-35" />

      {/* Atmospheric Center Spotlight + Contrast Scrim */}
      <div
        className="absolute inset-0"
        style={{
          background: `
            radial-gradient(ellipse 58% 54% at 50% 44%, ${stage.vignetteTint} 0%, rgba(8, 10, 12, 0.36) 66%, rgba(8, 10, 12, 0.82) 100%),
            linear-gradient(180deg, rgba(8, 10, 12, 0.56) 0%, rgba(8, 10, 12, 0.1) 36%, rgba(8, 10, 12, 0.22) 70%, rgba(8, 10, 12, 0.86) 100%)
          `,
        }}
      />

      {/* Crisp Square Pixel Motes (Fireflies / Embers / Snowflakes) */}
      {showAmbientMotes && (
        <div className="absolute inset-0 overflow-hidden">
          {AMBIENT_MOTES.map((mote, idx) => (
            <span
              key={idx}
              className="absolute"
              style={{
                left: mote.left,
                top: mote.top,
                width: `${mote.size + 1}px`,
                height: `${mote.size + 1}px`,
                backgroundColor: stage.accentColor,
                boxShadow: `2px 2px 0 rgba(8, 6, 5, 0.75)`,
                animation: `${getMoteAnimationName(stage.particles)} ${mote.duration}s steps(10) ${mote.delay}s infinite`,
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
};
