import React, {useEffect, useMemo, useRef, useState} from 'react';
import type {LandingCopy} from './landingCopy';
import {usePrefersReducedMotion} from './useInView';

interface ManifestoProps {
  copy: LandingCopy;
}

export const Manifesto: React.FC<ManifestoProps> = ({copy}) => {
  const reducedMotion = usePrefersReducedMotion();
  const contentRef = useRef<HTMLDivElement | null>(null);
  const [progress, setProgress] = useState(reducedMotion ? 1 : 0);

  useEffect(() => {
    if (reducedMotion) {
      setProgress(1);
      return;
    }
    let rafId = 0;

    const update = () => {
      rafId = 0;
      const node = contentRef.current;
      if (!node) return;
      const rect = node.getBoundingClientRect();
      const viewportHeight = window.innerHeight || 1;
      const start = viewportHeight * 0.88;
      const end = viewportHeight * 0.32;
      const span = Math.max(1, rect.height + start - end);
      const raw = (start - rect.top) / span;
      setProgress(Math.max(0, Math.min(1, raw)));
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
  }, [reducedMotion]);

  const paragraphs = copy.manifesto.paragraphs;
  const totalWords = useMemo(
    () =>
      paragraphs.reduce(
        (count, paragraph) => count + paragraph.split(/\s+/).filter(Boolean).length,
        0,
      ),
    [paragraphs],
  );

  let runningIndex = 0;

  return (
    <section
      id="manifesto"
      className="relative overflow-hidden border-t border-[var(--border-hairline)] px-4 py-16 sm:px-6 sm:py-24 lg:px-8"
    >
      <div className="fm-landing-glow-layer" aria-hidden="true">
        <span className="fm-landing-glow fm-landing-glow--amber" />
      </div>

      <div className="relative mx-auto grid max-w-6xl gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.16em] text-[var(--fm-accion)] uppercase">
            {copy.manifesto.kicker}
          </p>
          <h2 className="font-display mt-3 max-w-md text-3xl leading-tight tracking-[-0.03em] text-balance sm:text-4xl lg:text-5xl">
            {copy.manifesto.title}
          </h2>
        </div>

        <div ref={contentRef}>
          <div className="space-y-7 text-xl leading-relaxed sm:text-2xl sm:leading-relaxed">
            {paragraphs.map((paragraph, paragraphIndex) => {
              const words = paragraph.split(/\s+/).filter(Boolean);
              return (
                <p key={paragraphIndex} className="text-[var(--fm-texto)]">
                  {words.map((word, wordIndex) => {
                    const wordPosition = runningIndex;
                    runningIndex += 1;
                    const share = totalWords > 0 ? wordPosition / totalWords : 0;
                    const local = Math.max(
                      0,
                      Math.min(1, (progress - share * 0.72) / 0.22),
                    );
                    const opacity = reducedMotion ? 1 : 0.18 + local * 0.82;
                    return (
                      <React.Fragment key={`${paragraphIndex}-${wordIndex}-${word}`}>
                        <span
                          className="fm-manifesto-word"
                          style={reducedMotion ? undefined : {opacity}}
                        >
                          {word}
                        </span>
                        {wordIndex < words.length - 1 ? ' ' : null}
                      </React.Fragment>
                    );
                  })}
                </p>
              );
            })}
          </div>

          <div className="mt-10 grid gap-4 border-t border-[var(--border-hairline)] pt-8 sm:grid-cols-3">
            {copy.manifesto.pillars.map((pillar) => (
              <div key={pillar.title}>
                <h3 className="font-display text-base font-bold text-[var(--fm-texto)]">
                  {pillar.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--fm-secundario)]">
                  {pillar.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
