import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { NarrativeScene } from '../types';
import { assetService } from '../services/assetService';
import { audioService } from '../services/audioService';
import { NarrativeDirectorPlayer } from './NarrativeDirectorPlayer';
import { CinematicMediaFrame } from './CinematicMediaFrame';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Film,
  X,
  Feather,
  Sparkles,
} from 'lucide-react';

interface NarrativeModalProps {
  scene: NarrativeScene | null;
  allNarratives?: NarrativeScene[];
  onClose: () => void;
}

const MotionDiv = motion.div as any;

export const NarrativeModal: React.FC<NarrativeModalProps> = ({
  scene,
  allNarratives = [],
  onClose,
}) => {
  const [beatIndex, setBeatIndex] = useState(0);

  useEffect(() => {
    setBeatIndex(0);
  }, [scene?.id]);

  const beats = scene?.beats || [];
  const totalBeats = beats.length;
  const safeIndex = Math.min(beatIndex, Math.max(0, totalBeats - 1));
  const currentBeat = beats[safeIndex];
  const isLastBeat = safeIndex >= totalBeats - 1;

  const handleNext = () => {
    audioService.playUiSound('click');
    if (isLastBeat) {
      onClose();
    } else {
      setBeatIndex((prev) => Math.min(totalBeats - 1, prev + 1));
    }
  };

  const handlePrev = () => {
    if (safeIndex <= 0) return;
    audioService.playUiSound('click');
    setBeatIndex((prev) => Math.max(0, prev - 1));
  };

  useEffect(() => {
    if (!scene || scene.kind === 'DIRECTOR') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowRight' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (!scene) return null;

  if (scene.kind === 'DIRECTOR') {
    return (
      <NarrativeDirectorPlayer
        scene={scene}
        allNarratives={allNarratives}
        onClose={onClose}
      />
    );
  }

  if (!currentBeat) return null;

  const backdropImage =
    currentBeat.backgroundImage || scene.backgroundImage || 'bg_forest.jpg';
  const backdropStyle = assetService.getBackgroundStyle(backdropImage, scene.title);

  // ================= MODE A: TINY CINEMATIC THEATER =================
  if (scene.kind === 'CINEMATIC') {
    const activeMedia = currentBeat.media;
    const isBackdropMedia = Boolean(activeMedia && activeMedia.layout === 'BACKDROP');
    const isFramedMedia = Boolean(activeMedia && activeMedia.layout !== 'BACKDROP');

    return (
      <div
        data-testid="narrative-modal"
        data-narrative-kind="CINEMATIC"
        className="fixed inset-0 z-[140] bg-[#090705] flex flex-col justify-between overflow-hidden select-none"
      >
        {/* Atmospheric Backdrop OR Full-Screen Photo/Video Stage */}
        {isBackdropMedia && activeMedia ? (
          <CinematicMediaFrame
            media={activeMedia}
            alt={currentBeat.heading || scene.title}
            variant="backdrop"
          />
        ) : (
          <>
            <div
              className="absolute inset-0 bg-cover bg-center opacity-55 transition-all duration-700"
              style={backdropStyle}
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#090705] via-[#120f0c]/45 to-[#090705] pointer-events-none" />
            <div className="absolute inset-0 bg-radial from-transparent via-[#0e0b09]/40 to-[#090705]/95 pointer-events-none" />
          </>
        )}

        {/* Top Cinema Letterbox Bar */}
        <header className="relative z-20 bg-[#0c0907]/95 border-b border-[#e8ce9e]/14 px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <Film size={16} className="text-[#dfb563] shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] text-[#b6a68d] truncate">
                <span className="text-[#dfb563] font-medium">Cinematic</span>
                {scene.subtitle && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{scene.subtitle}</span>
                  </>
                )}
              </div>
              <h2 className="font-serif font-semibold text-sm sm:text-base text-[#f4ead5] truncate">
                {scene.title}
              </h2>
            </div>
          </div>

          <button
            type="button"
            data-testid="narrative-close-btn"
            onClick={() => {
              audioService.playUiSound('click');
              onClose();
            }}
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#1b1612] hover:bg-[#241d17] border border-[#e8ce9e]/18 text-xs font-medium text-[#cbbca3] hover:text-[#f4ead5] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>Skip</span>
            <X size={14} />
          </button>
        </header>

        {/* Center Cinematic Beat Stage */}
        <div
          className={`relative z-20 flex-1 flex justify-center px-4 sm:px-8 py-5 sm:py-6 overflow-y-auto ${
            isBackdropMedia ? 'items-end pb-6 sm:pb-8' : 'items-center'
          }`}
        >
          <AnimatePresence mode="wait">
            <MotionDiv
              key={currentBeat.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              className={`w-full ${
                isFramedMedia ? 'max-w-4xl' : 'max-w-2xl'
              } ${
                isBackdropMedia ? 'bg-[#14100c]/86' : 'bg-[#17120e]/92'
              } backdrop-blur-md border border-[#e8ce9e]/18 rounded-2xl p-5 sm:p-7 shadow-[0_24px_70px_rgba(0,0,0,0.85)]`}
            >
              <div
                className={
                  isFramedMedia
                    ? 'grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] gap-5 sm:gap-6 items-center'
                    : ''
                }
              >
                {isFramedMedia && activeMedia && (
                  <CinematicMediaFrame
                    media={activeMedia}
                    alt={currentBeat.heading || scene.title}
                    variant="framed"
                  />
                )}

                <div className="flex flex-col sm:flex-row items-start gap-4 sm:gap-5 min-w-0">
                  {currentBeat.portrait && (
                    <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden border border-[#dfb563]/45 bg-[#120f0c] shrink-0 shadow-lg">
                      <img
                        src={assetService.getAvatarUrl(currentBeat.portrait)}
                        alt={currentBeat.speaker || scene.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-top"
                      />
                    </div>
                  )}

                  <div className="min-w-0 flex-1 space-y-3">
                    {(currentBeat.speaker || currentBeat.caption) && (
                      <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                        {currentBeat.speaker && (
                          <span className="text-[#dfb563] font-semibold">
                            {currentBeat.speaker}
                          </span>
                        )}
                        {currentBeat.speaker && currentBeat.caption && (
                          <span className="text-[#70624f]" aria-hidden="true">·</span>
                        )}
                        {currentBeat.caption && (
                          <span className="text-[#b6a68d]">{currentBeat.caption}</span>
                        )}
                      </div>
                    )}

                    {currentBeat.heading && (
                      <h3
                        className="font-serif font-semibold text-xl sm:text-2xl text-[#f4ead5] leading-snug"
                        style={{ textWrap: 'balance' }}
                      >
                        {currentBeat.heading}
                      </h3>
                    )}

                    <p className="font-serif text-base sm:text-lg text-[#ebe0ca] leading-relaxed">
                      {currentBeat.body}
                    </p>
                  </div>
                </div>
              </div>
            </MotionDiv>
          </AnimatePresence>
        </div>

        {/* Bottom Cinema Letterbox Controls */}
        <footer className="relative z-20 bg-[#0c0907]/95 border-t border-[#e8ce9e]/14 px-4 sm:px-8 py-4">
          <div className={`${isFramedMedia ? 'max-w-4xl' : 'max-w-2xl'} mx-auto flex items-center justify-between gap-4`}>
            <button
              type="button"
              data-testid="narrative-prev-btn"
              disabled={safeIndex === 0}
              onClick={handlePrev}
              className={`min-h-[42px] px-3.5 py-2 rounded-xl border text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                safeIndex === 0
                  ? 'bg-[#14100d] border-[#e8ce9e]/8 text-[#635645] cursor-not-allowed'
                  : 'bg-[#1b1612] hover:bg-[#241d17] border-[#e8ce9e]/18 text-[#f4ead5] cursor-pointer'
              }`}
            >
              <ChevronLeft size={15} />
              <span>Previous</span>
            </button>

            <div className="flex items-center gap-2">
              {beats.map((b, idx) => (
                <button
                  key={b.id}
                  type="button"
                  aria-label={`Beat ${idx + 1} of ${totalBeats}`}
                  onClick={() => {
                    audioService.playUiSound('click');
                    setBeatIndex(idx);
                  }}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    idx === safeIndex
                      ? 'w-7 bg-[#dfb563]'
                      : idx < safeIndex
                        ? 'w-2 bg-[#dfb563]/45 hover:bg-[#dfb563]/70'
                        : 'w-2 bg-[#e8ce9e]/20 hover:bg-[#e8ce9e]/40'
                  }`}
                />
              ))}
            </div>

            <button
              type="button"
              data-testid="narrative-next-btn"
              onClick={handleNext}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-[#dfb563] hover:bg-[#ecc981] text-[#120f0c] font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>{isLastBeat ? 'Continue' : 'Next'}</span>
              {isLastBeat ? <Sparkles size={14} /> : <ChevronRight size={15} />}
            </button>
          </div>
        </footer>
      </div>
    );
  }

  // ================= MODE B: ILLUMINATED PARCHMENT WRITING / CODEX =================
  const bodyParagraphs = currentBeat.body
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div
      data-testid="narrative-modal"
      data-narrative-kind="WRITING"
      className="fixed inset-0 z-[140] bg-[#0b0907]/88 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 select-none"
    >
      <div className="w-full max-w-2xl max-h-[88vh] bg-[#1b1612] border border-[#dfb563]/35 rounded-2xl shadow-[0_28px_80px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden">
        {/* Illustrated Parchment Header Banner */}
        <div className="relative h-36 sm:h-44 shrink-0 overflow-hidden bg-[#120f0c] border-b border-[#e8ce9e]/16">
          <div
            className="absolute inset-0 bg-cover bg-center opacity-50"
            style={backdropStyle}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#1b1612] via-[#1b1612]/55 to-[#0c0a08]/65" />

          <button
            type="button"
            data-testid="narrative-close-btn"
            onClick={() => {
              audioService.playUiSound('click');
              onClose();
            }}
            aria-label="Close Writing"
            className="absolute top-3.5 right-3.5 z-20 p-2 rounded-xl bg-[#120f0c]/85 hover:bg-[#241d17] border border-[#e8ce9e]/20 text-[#cbbca3] hover:text-[#f4ead5] transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>

          <div className="absolute inset-x-0 bottom-0 z-10 px-6 pb-4">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#dfb563]">
              <span className="inline-flex items-center gap-1">
                <BookOpen size={12} />
                <span>Chronicle Writing</span>
              </span>
              {scene.eraLabel && (
                <>
                  <span className="text-[#8f806b]" aria-hidden="true">·</span>
                  <span className="text-[#cbbca3]">{scene.eraLabel}</span>
                </>
              )}
              {totalBeats > 1 && (
                <>
                  <span className="text-[#8f806b]" aria-hidden="true">·</span>
                  <span className="text-[#b6a68d] tabular-nums">
                    Page {safeIndex + 1} of {totalBeats}
                  </span>
                </>
              )}
            </div>
            <h2
              className="font-serif font-semibold text-2xl sm:text-3xl text-[#f4ead5] mt-1 leading-tight"
              style={{ textWrap: 'balance' }}
            >
              {scene.title}
            </h2>
            {scene.author && (
              <div className="mt-1 flex items-center gap-1.5 text-xs text-[#b6a68d]">
                <Feather size={12} className="text-[#dfb563]" />
                <span>Inscribed by {scene.author}</span>
              </div>
            )}
          </div>
        </div>

        {/* Manuscript Body */}
        <div className="flex-1 overflow-y-auto px-6 sm:px-8 py-6 space-y-5 bg-[#191410]">
          <AnimatePresence mode="wait">
            <MotionDiv
              key={currentBeat.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="space-y-4"
            >
              {currentBeat.heading && (
                <h3 className="font-serif font-semibold text-lg sm:text-xl text-[#ecc981] border-b border-[#e8ce9e]/14 pb-2">
                  {currentBeat.heading}
                </h3>
              )}

              {currentBeat.media && (
                <CinematicMediaFrame
                  media={currentBeat.media}
                  alt={currentBeat.heading || scene.title}
                  variant="framed"
                />
              )}

              <div className="space-y-4 font-serif text-[15px] sm:text-base text-[#ebe0ca] leading-[1.8]">
                {bodyParagraphs.map((para, idx) => (
                  <p
                    key={idx}
                    className={
                      idx === 0
                        ? 'first-letter:float-left first-letter:text-4xl first-letter:font-serif first-letter:font-semibold first-letter:text-[#dfb563] first-letter:mr-2.5 first-letter:leading-none first-letter:pt-1'
                        : ''
                    }
                  >
                    {para}
                  </p>
                ))}
              </div>

              {currentBeat.caption && (
                <div className="pt-3 border-t border-[#e8ce9e]/12 text-xs font-serif italic text-[#b6a68d] text-right">
                  — {currentBeat.caption}
                </div>
              )}
            </MotionDiv>
          </AnimatePresence>
        </div>

        {/* Folio Footer Navigation */}
        <div className="px-6 py-3.5 border-t border-[#e8ce9e]/14 bg-[#241d17] flex items-center justify-between gap-3 shrink-0">
          {totalBeats > 1 ? (
            <button
              type="button"
              data-testid="narrative-prev-btn"
              disabled={safeIndex === 0}
              onClick={handlePrev}
              className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                safeIndex === 0
                  ? 'bg-[#17120e] border-[#e8ce9e]/8 text-[#635645] cursor-not-allowed'
                  : 'bg-[#1b1612] hover:bg-[#2d241c] border-[#e8ce9e]/18 text-[#f4ead5] cursor-pointer'
              }`}
            >
              <ChevronLeft size={14} />
              <span>Previous Page</span>
            </button>
          ) : (
            <span className="text-xs text-[#b6a68d] truncate">
              {scene.subtitle || 'Archival Manuscript'}
            </span>
          )}

          <button
            type="button"
            data-testid="narrative-next-btn"
            onClick={handleNext}
            className="min-h-[40px] px-5 py-2 rounded-xl bg-[#dfb563] hover:bg-[#ecc981] text-[#120f0c] font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>{isLastBeat ? 'Close Manuscript' : 'Next Page'}</span>
            {!isLastBeat && <ChevronRight size={14} />}
          </button>
        </div>
      </div>
    </div>
  );
};
