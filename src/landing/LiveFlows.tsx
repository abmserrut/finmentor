import React from 'react';
import type {LandingCopy, LandingLang} from './landingCopy';
import {RevealTitle} from './RevealTitle';
import {useInView, usePrefersReducedMotion} from './useInView';
import {DebtFlow} from './flows/DebtFlow';
import {EnvelopesFlow} from './flows/EnvelopesFlow';
import {ImportFlow} from './flows/ImportFlow';
import {PaycheckFlow} from './flows/PaycheckFlow';
import {TutorFlow} from './flows/TutorFlow';

interface LiveFlowsProps {
  lang: LandingLang;
  copy: LandingCopy;
}

const PipelineStrip: React.FC<{copy: LandingCopy}> = ({copy}) => {
  const reducedMotion = usePrefersReducedMotion();
  const {ref, inView} = useInView<HTMLDivElement>('180px 0px', 0.12, false);

  return (
    <div
      ref={ref}
      role="group"
      aria-label={copy.flows.pipelineAriaLabel}
      className={`fm-gradient-border mt-8 rounded-[26px] border border-[var(--border-hairline)] bg-[var(--fm-superficie)] p-4 sm:p-5 ${
        !inView ? 'fm-flow-paused' : ''
      } ${reducedMotion ? 'fm-flow-settled' : ''}`}
    >
      <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
        <h3 className="text-[11px] font-semibold tracking-[0.14em] text-[var(--fm-accion)] uppercase">
          {copy.flows.pipelineLabel}
        </h3>
        <p className="text-xs leading-relaxed text-[var(--fm-secundario)]">
          {copy.flows.pipelineNote}
        </p>
      </div>

      <div className="relative mt-5 px-1">
        <svg
          className="pointer-events-none absolute top-[5px] left-0 h-2.5 w-full"
          viewBox="0 0 1000 10"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <line
            x1="100"
            y1="5"
            x2="900"
            y2="5"
            pathLength={100}
            className="fm-pipeline-line"
          />
          <line
            x1="100"
            y1="5"
            x2="900"
            y2="5"
            pathLength={100}
            className="fm-pipeline-beam fm-loop-anim"
          />
        </svg>

        <ol className="relative grid grid-cols-5 gap-1">
          {copy.flows.pipelineNodes.map((node) => (
            <li
              key={node}
              className="fm-pipeline-node flex min-w-0 flex-col items-center gap-2 text-center"
            >
              <span
                className="fm-pipeline-node-dot fm-loop-anim"
                aria-hidden="true"
              />
              <span className="text-[10px] leading-tight font-medium text-balance text-[var(--fm-secundario)] sm:text-xs">
                {node}
              </span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
};

const FlowReveal: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({children, className = ''}) => {
  const {ref, inView} = useInView<HTMLDivElement>('160px 0px', 0.06, false);

  return (
    <div
      ref={ref}
      className={`fm-flow-reveal ${inView ? 'is-in-view' : ''} ${className}`}
    >
      {children}
    </div>
  );
};

export const LiveFlows: React.FC<LiveFlowsProps> = ({lang, copy}) => (
  <section
    id="flows"
    className="relative border-t border-[var(--border-hairline)] px-4 py-16 sm:px-6 sm:py-24 lg:px-8"
  >
    <div className="mx-auto max-w-6xl">
      <div className="mx-auto max-w-3xl text-center">
        <p className="text-[11px] font-semibold tracking-[0.16em] text-[var(--fm-accion)] uppercase">
          {copy.flows.kicker}
        </p>
        <RevealTitle className="font-display mt-3 text-3xl leading-tight tracking-[-0.03em] text-balance sm:text-4xl lg:text-5xl">
          {copy.flows.title}
        </RevealTitle>
        <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-[var(--fm-secundario)] sm:text-base">
          {copy.flows.description}
        </p>
      </div>

      <PipelineStrip copy={copy} />

      <FlowReveal className="mt-6">
        <PaycheckFlow lang={lang} copy={copy} />
      </FlowReveal>

      <div className="fm-flow-grid mt-6 grid gap-5 lg:grid-cols-2">
        <FlowReveal className="h-full">
          <ImportFlow lang={lang} copy={copy} />
        </FlowReveal>
        <FlowReveal className="h-full">
          <TutorFlow copy={copy} />
        </FlowReveal>
        <FlowReveal className="h-full">
          <DebtFlow lang={lang} copy={copy} />
        </FlowReveal>
        <FlowReveal className="h-full">
          <EnvelopesFlow lang={lang} copy={copy} />
        </FlowReveal>
      </div>
    </div>
  </section>
);
