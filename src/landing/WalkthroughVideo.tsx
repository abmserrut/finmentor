import React, {useEffect, useRef, useState} from 'react';
import {Captions, Play} from 'lucide-react';
import {FinMentorLockup} from '../components/BrandLogo';
import type {LandingCopy} from './landingCopy';
import {RevealTitle} from './RevealTitle';
import {usePrefersReducedMotion} from './useInView';

interface WalkthroughVideoProps {
  copy: LandingCopy;
}

const DESKTOP_MOTION_QUERY = '(min-width: 768px)';

/**
 * PR #23 slot: place the approved loop at public/media/finmentor-hero-loop.mp4
 * and captions at public/media/finmentor-captions-en.vtt, then set this path.
 * Leaving it empty keeps the player free of broken media requests.
 */
const WALKTHROUGH_VIDEO_SRC = '';

function readDesktopMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia(DESKTOP_MOTION_QUERY).matches;
}

export const WalkthroughVideo: React.FC<WalkthroughVideoProps> = ({copy}) => {
  const reducedMotion = usePrefersReducedMotion();
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [isDesktop, setIsDesktop] = useState(readDesktopMotion);
  const [frameMotion, setFrameMotion] = useState({scale: 0.84, translateY: 32});
  const motionEnabled = isDesktop && !reducedMotion;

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
          <div className="overflow-hidden rounded-[28px] border border-[var(--fm-borde)] bg-[var(--fm-superficie)] p-2 shadow-[0_30px_90px_-48px_rgba(0,0,0,0.9)]">
            <div className="relative aspect-video overflow-hidden rounded-[22px] border border-[var(--border-hairline)] bg-[var(--fm-canvas)]">
              {WALKTHROUGH_VIDEO_SRC ? (
                <video
                  className="h-full w-full object-cover"
                  controls
                  playsInline
                  preload="metadata"
                  aria-label={copy.walkthrough.sceneTitle}
                >
                  <source src={WALKTHROUGH_VIDEO_SRC} type="video/mp4" />
                  <track
                    kind="captions"
                    src="/media/finmentor-captions-en.vtt"
                    srcLang="en"
                    label="English"
                    default
                  />
                </video>
              ) : (
                <>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_18%_18%,rgba(86,212,195,0.22),transparent_42%),radial-gradient(circle_at_82%_28%,rgba(255,192,90,0.16),transparent_38%),radial-gradient(circle_at_55%_100%,rgba(122,214,146,0.16),transparent_48%)]"
                  />
                  <div className="relative flex h-full flex-col justify-between p-4 sm:p-7">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 rounded-full border border-[var(--fm-borde)] bg-[var(--fm-superficie)]/80 px-3 py-1.5 text-[11px] font-semibold text-[var(--fm-secundario)]">
                        <Play className="h-3 w-3 text-[var(--fm-accion)]" aria-hidden="true" />
                        {copy.walkthrough.badge}
                      </span>
                      <span className="hidden rounded-full border border-[var(--fm-borde)] px-2.5 py-1 font-mono text-[10px] text-[var(--fm-secundario)] sm:inline-block">
                        16:9 / 0:45
                      </span>
                    </div>

                    <div className="my-auto max-w-2xl py-3 sm:py-5">
                      <FinMentorLockup
                        variant="bare"
                        iconSize={38}
                        interactive={false}
                        wordmarkClassName="text-[22px] leading-none"
                      />
                      <h3 className="font-display mt-4 text-2xl leading-[1.02] tracking-[-0.03em] text-balance sm:text-4xl">
                        {copy.walkthrough.sceneTitle}
                      </h3>
                      <p className="mt-2 max-w-xl text-xs leading-relaxed text-[var(--fm-secundario)] sm:text-sm">
                        {copy.walkthrough.sceneSubtitle}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {copy.walkthrough.chapters.map((chapter) => (
                        <span
                          key={chapter.time}
                          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--fm-borde)] bg-[var(--fm-superficie)]/70 px-2.5 py-1 text-[10px] text-[var(--fm-secundario)] sm:text-[11px]"
                        >
                          <span className="font-mono text-[var(--fm-accion)]">
                            {chapter.time}
                          </span>
                          <span className="hidden sm:inline">{chapter.label}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="px-3 pb-2 pt-3">
              <div
                role="progressbar"
                aria-label={copy.walkthrough.progressLabel}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={34}
                className="h-1.5 overflow-hidden rounded-full bg-[var(--bg-subtle)]"
              >
                <div className="h-full w-[34%] rounded-full bg-[var(--fm-accion)]" />
              </div>
            </div>
          </div>
        </div>

        <div className="mx-auto mt-6 grid max-w-4xl gap-4 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--fm-superficie)] p-5">
            <h3 className="text-xs font-semibold tracking-[0.14em] text-[var(--fm-secundario)] uppercase">
              {copy.walkthrough.kicker}
            </h3>
            <ol className="mt-3 grid gap-2.5 sm:grid-cols-2">
              {copy.walkthrough.chapters.map((chapter) => (
                <li key={chapter.time} className="flex items-baseline gap-3 text-sm">
                  <span className="font-mono text-xs text-[var(--fm-accion)]">
                    {chapter.time}
                  </span>
                  <span className="text-[var(--fm-texto)]">{chapter.label}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--fm-superficie)] p-5">
            <h3 className="flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-[var(--fm-secundario)] uppercase">
              <Captions className="h-4 w-4 text-[var(--fm-accion)]" aria-hidden="true" />
              {copy.walkthrough.captionsTitle}
            </h3>
            <ul className="mt-3 space-y-3">
              {copy.walkthrough.captions.map((caption, index) => (
                <li
                  key={caption.time}
                  className={`grid grid-cols-[2.8rem_1fr] gap-3 text-sm leading-snug ${
                    index === 0
                      ? 'text-[var(--fm-texto)]'
                      : 'text-[var(--fm-secundario)]'
                  }`}
                >
                  <span className="font-mono text-xs text-[var(--fm-accion)]">
                    {caption.time}
                  </span>
                  <span>{caption.text}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <p className="mx-auto mt-4 max-w-2xl text-center text-xs leading-relaxed text-[var(--fm-secundario)]">
          {copy.walkthrough.note}
        </p>
      </div>
    </section>
  );
};
