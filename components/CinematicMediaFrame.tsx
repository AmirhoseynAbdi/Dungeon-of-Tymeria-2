import React, { useEffect, useRef, useState } from 'react';
import { NarrativeMediaAttachment, NarrativeMediaKind } from '../types';
import { dataUrlToBytes } from '../services/wavSynthService';
import { Film, ImageOff, Pause, Play, Volume2, VolumeX } from 'lucide-react';

/**
 * Converts `data:video/...` URIs into native `blob:` Object URLs so browsers
 * can seek, loop, and decode uploaded videos reliably without data-URI media limits.
 */
export function usePlayableMediaSrc(url: string, kind: NarrativeMediaKind): string {
  const [resolvedSrc, setResolvedSrc] = useState<string>(() =>
    kind === 'VIDEO' && url.startsWith('data:') ? '' : url
  );

  useEffect(() => {
    if (kind !== 'VIDEO' || !url.startsWith('data:')) {
      setResolvedSrc(url);
      return;
    }

    const decoded = dataUrlToBytes(url);
    if (!decoded) {
      setResolvedSrc(url);
      return;
    }

    const blob = new Blob([decoded.bytes.buffer as ArrayBuffer], {
      type: decoded.mimeType || 'video/webm',
    });
    const objectUrl = URL.createObjectURL(blob);
    setResolvedSrc(objectUrl);

    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [url, kind]);

  return resolvedSrc;
}

interface CinematicMediaFrameProps {
  media: NarrativeMediaAttachment;
  alt: string;
  /** External pause signal (e.g. when NarrativeDirectorPlayer is paused) */
  paused?: boolean;
  /** Render variant: 'framed' sits alongside text; 'backdrop' fills the full stage behind text */
  variant?: 'framed' | 'backdrop';
  className?: string;
}

export const CinematicMediaFrame: React.FC<CinematicMediaFrameProps> = ({
  media,
  alt,
  paused = false,
  variant,
  className = '',
}) => {
  const mode = variant ?? (media.layout === 'BACKDROP' ? 'backdrop' : 'framed');
  const resolvedSrc = usePlayableMediaSrc(media.url, media.kind);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isMuted, setIsMuted] = useState<boolean>(media.muted !== false);
  const [isUserPaused, setIsUserPaused] = useState<boolean>(false);
  const [hasError, setHasError] = useState<boolean>(false);

  useEffect(() => {
    setIsMuted(media.muted !== false);
    setIsUserPaused(false);
    setHasError(false);
  }, [media.url, media.kind, media.muted]);

  useEffect(() => {
    if (media.kind !== 'VIDEO') return;
    const el = videoRef.current;
    if (!el) return;
    el.muted = isMuted;
  }, [isMuted, media.kind, resolvedSrc]);

  useEffect(() => {
    if (media.kind !== 'VIDEO' || !resolvedSrc) return;
    const el = videoRef.current;
    if (!el) return;
    if (paused || isUserPaused) {
      el.pause();
    } else {
      const playPromise = el.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          // Autoplay may be blocked by browser policy; user can click Play control
        });
      }
    }
  }, [paused, isUserPaused, media.kind, resolvedSrc]);

  const togglePlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsUserPaused((prev) => !prev);
  };

  const toggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsMuted((prev) => !prev);
  };

  // ================= FULL-SCREEN BACKDROP STAGE =================
  if (mode === 'backdrop') {
    return (
      <div
        data-testid="cinematic-media-frame"
        data-media-kind={media.kind}
        data-media-layout="BACKDROP"
        className={`absolute inset-0 overflow-hidden ${className}`}
      >
        {media.kind === 'VIDEO' ? (
          hasError || !resolvedSrc ? (
            <div className="w-full h-full bg-[#120f0c]" />
          ) : (
            <video
              ref={videoRef}
              key={resolvedSrc}
              src={resolvedSrc}
              playsInline
              autoPlay
              loop={media.loop !== false}
              muted={isMuted}
              onError={() => setHasError(true)}
              className="w-full h-full object-cover opacity-80"
            />
          )
        ) : hasError ? (
          <div className="w-full h-full bg-[#120f0c]" />
        ) : (
          <img
            src={resolvedSrc}
            alt={media.caption || alt}
            referrerPolicy="no-referrer"
            onError={() => setHasError(true)}
            className="w-full h-full object-cover opacity-80"
          />
        )}

        {/* Warm cinematic vignette so narrative prose stays crisp over full-screen media */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#090705]/75 via-[#120f0c]/25 to-[#090705]/92 pointer-events-none" />

        {media.kind === 'VIDEO' && !hasError && (
          <div className="absolute bottom-24 right-4 sm:right-8 z-30 flex items-center gap-2">
            <button
              type="button"
              data-testid="cinematic-video-play-btn"
              onClick={togglePlay}
              aria-label={paused || isUserPaused ? 'Play video' : 'Pause video'}
              className="min-h-[40px] min-w-[40px] px-2.5 rounded-xl bg-[#120f0c]/85 hover:bg-[#1b1612] border border-[#e8ce9e]/22 text-[#f4ead5] flex items-center justify-center gap-1.5 text-xs transition-colors cursor-pointer"
            >
              {paused || isUserPaused ? (
                <Play size={14} className="text-[#dfb563]" />
              ) : (
                <Pause size={14} className="text-[#dfb563]" />
              )}
            </button>
            <button
              type="button"
              data-testid="cinematic-video-mute-btn"
              onClick={toggleMute}
              aria-label={isMuted ? 'Unmute video' : 'Mute video'}
              className="min-h-[40px] min-w-[40px] px-2.5 rounded-xl bg-[#120f0c]/85 hover:bg-[#1b1612] border border-[#e8ce9e]/22 text-[#f4ead5] flex items-center justify-center gap-1.5 text-xs transition-colors cursor-pointer"
            >
              {isMuted ? (
                <VolumeX size={14} className="text-[#b6a68d]" />
              ) : (
                <Volume2 size={14} className="text-[#dfb563]" />
              )}
            </button>
          </div>
        )}
      </div>
    );
  }

  // ================= FRAMED SHOWCASE PAIRED WITH TEXT =================
  return (
    <figure
      data-testid="cinematic-media-frame"
      data-media-kind={media.kind}
      data-media-layout="FRAMED"
      className={`space-y-2 ${className}`}
    >
      <div className="relative w-full aspect-video rounded-xl overflow-hidden border border-[#dfb563]/30 bg-[#0d0a08] shadow-[0_14px_40px_rgba(0,0,0,0.65)]">
        {media.kind === 'VIDEO' ? (
          hasError ? (
            <div className="w-full h-full flex flex-col items-center justify-center gap-2 px-4 text-center text-[#b6a68d]">
              <Film size={24} className="text-[#dfb563]/70" />
              <p className="text-xs">Unable to play video from this source.</p>
            </div>
          ) : !resolvedSrc ? (
            <div className="w-full h-full bg-[#0d0a08]" />
          ) : (
            <>
              <video
                ref={videoRef}
                key={resolvedSrc}
                src={resolvedSrc}
                playsInline
                autoPlay
                loop={media.loop !== false}
                muted={isMuted}
                onClick={togglePlay}
                onError={() => setHasError(true)}
                className="w-full h-full object-cover cursor-pointer"
              />
              <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#090705]/85 to-transparent pointer-events-none" />
              <div className="absolute bottom-2.5 right-2.5 z-10 flex items-center gap-1.5">
                <button
                  type="button"
                  data-testid="cinematic-video-play-btn"
                  onClick={togglePlay}
                  aria-label={paused || isUserPaused ? 'Play video' : 'Pause video'}
                  className="min-h-[38px] min-w-[38px] px-2.5 rounded-lg bg-[#120f0c]/88 hover:bg-[#1b1612] border border-[#e8ce9e]/22 text-[#f4ead5] flex items-center justify-center transition-colors cursor-pointer"
                >
                  {paused || isUserPaused ? (
                    <Play size={14} className="text-[#dfb563]" />
                  ) : (
                    <Pause size={14} className="text-[#dfb563]" />
                  )}
                </button>
                <button
                  type="button"
                  data-testid="cinematic-video-mute-btn"
                  onClick={toggleMute}
                  aria-label={isMuted ? 'Unmute video' : 'Mute video'}
                  className="min-h-[38px] min-w-[38px] px-2.5 rounded-lg bg-[#120f0c]/88 hover:bg-[#1b1612] border border-[#e8ce9e]/22 text-[#f4ead5] flex items-center justify-center transition-colors cursor-pointer"
                >
                  {isMuted ? (
                    <VolumeX size={14} className="text-[#b6a68d]" />
                  ) : (
                    <Volume2 size={14} className="text-[#dfb563]" />
                  )}
                </button>
              </div>
            </>
          )
        ) : hasError ? (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 px-4 text-center text-[#b6a68d]">
            <ImageOff size={24} className="text-[#dfb563]/70" />
            <p className="text-xs">Unable to load photo from this source.</p>
          </div>
        ) : (
          <>
            <img
              src={media.url}
              alt={media.caption || alt}
              referrerPolicy="no-referrer"
              onError={() => setHasError(true)}
              className="w-full h-full object-cover scale-[1.03]"
            />
            <div className="absolute inset-0 ring-1 ring-inset ring-[#e8ce9e]/12 rounded-xl pointer-events-none" />
          </>
        )}
      </div>

      {media.caption && (
        <figcaption className="text-xs font-serif italic text-[#b6a68d] px-0.5">
          {media.caption}
        </figcaption>
      )}
    </figure>
  );
};
