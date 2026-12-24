import React, {useCallback, useEffect, useId, useRef, useState} from 'react';
import {Captions, ChevronDown, Pause, Play} from 'lucide-react';
import type {LandingCopy, LandingLang} from './landingCopy';
import {RevealTitle} from './RevealTitle';
import {useInView, usePrefersReducedMotion} from './useInView';

interface WalkthroughVideoProps {
  lang: LandingLang;
  copy: LandingCopy;
}

const DESKTOP_MOTION_QUERY = '(min-width: 768px)';
const FALLBACK_DURATION_SECONDS = 20;

const WALKTHROUGH_MEDIA: Record<
  LandingLang,
  {loopSrc: string; posterSrc: string; captionsSrc: string}
> = {
  en: {
    loopSrc: '/launch/finmentor-hero-loop.mp4',
    posterSrc: '/launch/finmentor-poster.jpg',
    captionsSrc: '/launch/finmentor-captions-en.vtt',
  },
  es: {
    loopSrc: '/launch/finmentor-hero-loop-es.mp4',
    posterSrc: '/launch/finmentor-poster-es.jpg',
    captionsSrc: '/launch/finmentor-captions-es.vtt',
  },
};

function readDesktopMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia(DESKTOP_MOTION_QUERY).matches;
}

function formatTime(seconds: number): string {
  const safe = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
  const rounded = Math.floor(safe);
  const minutes = Math.floor(rounded / 60);
  const remainder = String(rounded % 60).padStart(2, '0');
  return `${minutes}:${remainder}`;
}

export const WalkthroughVideo: React.FC<WalkthroughVideoProps> = ({lang, copy}) => {
  const media = WALKTHROUGH_MEDIA[lang];
  const reducedMotion = usePrefersReducedMotion();
  const frameRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isDesktop, setIsDesktop] = useState(readDesktopMotion);
  const [frameMotion, setFrameMotion] = useState({scale: 0.84, translateY: 32});
  const motionEnabled = isDesktop && !reducedMotion;

  const {ref: inViewRef, inView} = useInView<HTMLDivElement>(
    '0px',
    0.35,
    false,
    false,
  );

  const [isPlaying, setIsPlaying] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [captionsOn, setCaptionsOn] = useState(true);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(FALLBACK_DURATION_SECONDS);
  const detailsPanelId = useId();

  // Reset playback state cleanly whenever the landing language switches.
  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(FALLBACK_DURATION_SECONDS);
  }, [lang]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const query = window.matchMedia(DESKTOP_MOTION_QUERY);
    const handleChange = () => setIsDesktop(query.matches);
    handleChange();
    if (typeof query.addEventListener === 'function') {
      query.addEventListener('change', handleChange);
      return () => query.removeEventListener('change', handleChange);
    }
    query.addListener(handleChange);
    return () => query.removeListener(handleChange);
  }, []);

  useEffect(() => {
    if (!motionEnabled) return;
    let rafId = 0;

    const update = () => {
      rafId = 0;
      const node = frameRef.current;
      if (!node) return;
      const rect = node.getBoundingClientRect();
      const viewportHeight = window.innerHeight || 1;
      const start = viewportHeight * 0.92;
      const end = viewportHeight * 0.38;
      const span = Math.max(1, start - end);
      const progress = Math.max(0, Math.min(1, (start - rect.top) / span));
      const eased = progress * progress * (3 - 2 * progress);
      const next = {
        scale: 0.84 + eased * 0.16,
        translateY: (1 - eased) * 32,
      };
      setFrameMotion((previous) =>
        Math.abs(previous.scale - next.scale) < 0.0005 &&
        Math.abs(previous.translateY - next.translateY) < 0.02
          ? previous
          : next,
      );
    };

    const schedule = () => {
      if (!rafId) rafId = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', schedule, {passive: true});
    window.addEventListener('resize', schedule);
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [motionEnabled]);

  useEffect(() => {
    const video = videoRef.current;
    if (video) video.muted = true;
  }, [lang]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (!inView && !video.paused) {
      video.pause();
    }
  }, [inView, lang]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (!inView || reducedMotion || userPaused) return;
    const promise = video.play();
    if (promise && typeof promise.catch === 'function') {
      promise.catch(() => {
        // Autoplay may be blocked by the browser; poster and controls remain usable.
      });
    }
  }, [inView, lang, reducedMotion, userPaused]);

  useEffect(() => {
    if (reducedMotion) {
      videoRef.current?.pause();
    }
  }, [reducedMotion, lang]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const mode: TextTrackMode = captionsOn ? 'showing' : 'hidden';
    const syncTrackMode = () => {
      for (let index = 0; index < video.textTracks.length; index += 1) {
        const track = video.textTracks[index];
        if (track) track.mode = mode;
      }
    };
    syncTrackMode();
    video.addEventListener('loadedmetadata', syncTrackMode);
    return () => video.removeEventListener('loadedmetadata', syncTrackMode);
  }, [captionsOn, lang]);

  const togglePlayback = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      setUserPaused(false);
      const promise = video.play();
      if (promise && typeof promise.catch === 'function') {
        promise.catch(() => {
          // Playback errors leave the poster and controls in place.
        });
      }
    } else {
      setUserPaused(true);
      video.pause();
    }
  }, []);

  const toggleCaptions = useCallback(() => {
    setCaptionsOn((previous) => !previous);
  }, []);

  const seekToChapter = useCallback((time: string) => {
    const [minutesPart, secondsPart] = time.split(':');
    const minutes = Number(minutesPart);
    const seconds = Number(secondsPart);
    const target = minutes * 60 + seconds;
    if (!Number.isFinite(target)) return;
    const video = videoRef.current;
    if (video) {
      try {
        video.currentTime = target;
      } catch {
        // Media controls stay usable even if the video is still loading.
      }
    }
    setCurrentTime(target);
  }, []);

  const safeDuration = duration > 0 ? duration : FALLBACK_DURATION_SECONDS;
  const progressPercent = Math.min(
    100,
    Math.max(0, (currentTime / safeDuration) * 100),
  );
  const playLabel = isPlaying ? copy.walkthrough.pauseLabel : copy.walkthrough.playLabel;

  return (
    <section
      id="walkthrough"
      className="relative border-t border-[var(--border-hairline)] px-4 py-16 sm:px-6 sm:py-24 lg:px-8"
    >
      <div className="mx-auto max-w-6xl">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-[11px] font-semibold tracking-[0.16em] text-[var(--fm-accion)] uppercase">
            {copy.walkthrough.kicker}
          </p>
          <RevealTitle className="font-display mt-3 text-3xl leading-tight tracking-[-0.03em] text-balance sm:text-4xl lg:text-5xl">
            {copy.walkthrough.title}
          </RevealTitle>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-[var(--fm-secundario)] sm:text-base">
            {copy.walkthrough.description}
          </p>
        </div>

        <div
          ref={frameRef}
          data-scroll-motion={motionEnabled ? 'on' : 'off'}
          className="fm-video-frame mx-auto mt-10 max-w-4xl origin-center"
          style={
            motionEnabled
              ? {
                  transform: `translate3d(0, ${frameMotion.translateY.toFixed(2)}px, 0) scale(${frameMotion.scale.toFixed(4)})`,
                }
              : undefined
          }
        >
          <div
            ref={inViewRef}
            className="fm-gradient-border rounded-[28px] border border-[var(--fm-borde)] bg-[var(--fm-superficie)] p-2 shadow-[0_30px_90px_-48px_rgba(0,0,0,0.9)]"
          >
            <div className="relative aspect-video overflow-hidden rounded-[22px] border border-[var(--border-hairline)] bg-[var(--fm-canvas)]">
              <video
                key={lang}
                ref={videoRef}
                className="fm-walkthrough-video h-full w-full cursor-pointer object-cover"
                muted
                loop
                playsInline
                preload="metadata"
                poster={media.posterSrc}
                aria-label={copy.walkthrough.sceneTitle}
                onClick={togglePlayback}
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                onLoadedMetadata={(event) => {
                  const nextDuration = event.currentTarget.duration;
                  if (Number.isFinite(nextDuration) && nextDuration > 0) {
                    setDuration(nextDuration);
                  }
                }}
                onTimeUpdate={(event) => {
                  const nextTime = event.currentTarget.currentTime;
                  setCurrentTime(Number.isFinite(nextTime) ? nextTime : 0);
                }}
              >
                <source src={media.loopSrc} type="video/mp4" />
                <track
                  kind="captions"
                  src={media.captionsSrc}
                  srcLang={lang}
                  label={copy.walkthrough.captionsTrackLabel}
                  default
                />
              </video>
            </div>

            <div className="px-1.5 pb-1.5 pt-3 sm:px-2.5">
              <div className="flex items-center gap-2 sm:gap-3">
                <button
                  type="button"
                  onClick={togglePlayback}
                  aria-label={playLabel}
                  title={playLabel}
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-transparent bg-[var(--fm-accion)] text-[var(--fm-tinta-accion)] transition-colors hover:bg-[var(--fm-mint)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--fm-accion)]"
                >
                  {isPlaying ? (
                    <Pause className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Play className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>

                <div className="min-w-0 flex-1">
                  <div
                    role="progressbar"
                    aria-label={copy.walkthrough.progressLabel}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(progressPercent)}
                    className="h-1.5 overflow-hidden rounded-full bg-[var(--bg-subtle)]"
                  >
                    <div
                      className="h-full rounded-full bg-[var(--fm-accion)] transition-[width] duration-200 ease-linear"
                      style={{width: `${progressPercent.toFixed(2)}%`}}
                    />
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2 text-[11px] leading-none text-[var(--fm-secundario)]">
                    <span className="font-mono tabular-nums whitespace-nowrap">
                      {formatTime(currentTime)} / {formatTime(safeDuration)}
                    </span>
                    <span className="hidden truncate sm:inline">
                      {copy.walkthrough.badge}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={toggleCaptions}
                  aria-label={copy.walkthrough.captionsToggleLabel}
                  aria-pressed={captionsOn}
                  title={copy.walkthrough.captionsToggleLabel}
                  className={`inline-flex h-9 shrink-0 items-center justify-center rounded-full border px-2.5 text-xs font-semibold tracking-wider transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--fm-accion)] ${
                    captionsOn
                      ? 'border-[var(--fm-accion)] bg-[var(--accent-emerald-soft)] text-[var(--fm-accion)]'
                      : 'border-[var(--fm-borde)] bg-[var(--fm-superficie)] text-[var(--fm-secundario)] hover:text-[var(--fm-texto)]'
                  }`}
                >
                  <span aria-hidden="true" className={captionsOn ? undefined : 'opacity-60'}>
                    CC
                  </span>
                </button>
              </div>

              <div className="mt-2 border-t border-[var(--border-hairline)] pt-1.5">
                <button
                  type="button"
                  onClick={() => setDetailsOpen((open) => !open)}
                  aria-expanded={detailsOpen}
                  aria-controls={detailsPanelId}
                  className="inline-flex items-center gap-1.5 rounded-full px-1.5 py-1 text-[11px] font-medium text-[var(--fm-secundario)] transition-colors hover:text-[var(--fm-texto)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--fm-accion)]"
                >
                  <span>{copy.walkthrough.chaptersTranscriptLabel}</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform duration-200 ${
                      detailsOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {detailsOpen ? (
                  <div
                    id={detailsPanelId}
                    className="mt-2 grid gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3 sm:grid-cols-2"
                  >
                    <div className="min-w-0">
                      <h3 className="text-[10px] font-semibold tracking-[0.14em] text-[var(--fm-secundario)] uppercase">
                        {copy.walkthrough.kicker}
                      </h3>
                      <ol className="mt-2 grid gap-1">
                        {copy.walkthrough.chapters.map((chapter) => (
                          <li key={chapter.time}>
                            <button
                              type="button"
                              onClick={() => seekToChapter(chapter.time)}
                              className="flex w-full items-baseline gap-2.5 rounded-lg px-2 py-1.5 text-left text-[13px] leading-snug transition-colors hover:bg-[var(--fm-superficie)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--fm-accion)]"
                            >
                              <span className="shrink-0 font-mono text-[11px] text-[var(--fm-accion)]">
                                {chapter.time}
                              </span>
                              <span className="text-[var(--fm-texto)]">
                                {chapter.label}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ol>
                    </div>

                    <div className="min-w-0 border-t border-[var(--border-hairline)] pt-3 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-3">
                      <h3 className="flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.14em] text-[var(--fm-secundario)] uppercase">
                        <Captions
                          className="h-3.5 w-3.5 text-[var(--fm-accion)]"
                          aria-hidden="true"
                        />
                        {copy.walkthrough.captionsTitle}
                      </h3>
                      <ul className="mt-2 space-y-2">
                        {copy.walkthrough.captions.map((caption, index) => (
                          <li
                            key={caption.time}
                            className={`grid grid-cols-[2.6rem_1fr] gap-2 text-[13px] leading-snug ${
                              index === 0
                                ? 'text-[var(--fm-texto)]'
                                : 'text-[var(--fm-secundario)]'
                            }`}
                          >
                            <span className="font-mono text-[11px] text-[var(--fm-accion)]">
                              {caption.time}
                            </span>
                            <span>{caption.text}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </div>

        <p className="mx-auto mt-4 max-w-2xl text-center text-xs leading-relaxed text-[var(--fm-secundario)]">
          {copy.walkthrough.note}
        </p>
      </div>
    </section>
  );
};
