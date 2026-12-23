import React from 'react';
import type {LandingCopy} from './landingCopy';
import {RevealTitle} from './RevealTitle';
import {useInView} from './useInView';

interface HowItWorksProps {
  copy: LandingCopy;
}

export const HowItWorks: React.FC<HowItWorksProps> = ({copy}) => {
  const {ref, inView} = useInView<HTMLDivElement>('120px 0px', 0.2, false);

  return (
    <section
      id="how-it-works"
      className="relative border-t border-[var(--border-hairline)] px-4 py-16 sm:px-6 sm:py-24 lg:px-8"
    >
      <div className="mx-auto max-w-4xl">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-[11px] font-semibold tracking-[0.16em] text-[var(--fm-accion)] uppercase">
            {copy.howItWorks.kicker}
          </p>
          <RevealTitle className="font-display mt-3 text-3xl leading-tight tracking-[-0.03em] text-balance sm:text-4xl lg:text-5xl">
            {copy.howItWorks.title}
          </RevealTitle>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-[var(--fm-secundario)] sm:text-base">
            {copy.howItWorks.description}
          </p>
        </div>

        <div
          ref={ref}
          className={`fm-how-steps relative mx-auto mt-10 max-w-2xl ${
            inView ? 'is-in-view' : ''
          }`}
        >
          <span className="sr-only">{copy.howItWorks.lineLabel}</span>
          <div className="fm-how-line" aria-hidden="true">
            <span className="fm-how-line-fill" />
          </div>
          <ol className="space-y-8">
            {copy.howItWorks.steps.map((step) => (
              <li key={step.number} className="relative flex items-start gap-5">
                <span className="relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--fm-borde)] bg-[var(--fm-superficie)] font-mono text-[11px] font-semibold text-[var(--fm-accion)] shadow-[0_8px_20px_-12px_rgba(0,0,0,0.8)]">
                  {step.number}
                </span>
                <div className="pt-1.5 pb-1">
                  <h3 className="font-display text-xl font-bold tracking-[-0.02em] sm:text-2xl">
                    {step.title}
                  </h3>
                  <p className="mt-2 max-w-xl text-sm leading-relaxed text-[var(--fm-secundario)] sm:text-[15px]">
                    {step.body}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
};
