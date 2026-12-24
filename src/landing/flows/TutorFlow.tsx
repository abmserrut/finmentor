import React from 'react';
import {Info, MessageCircle, ShieldCheck} from 'lucide-react';
import type {LandingCopy} from '../landingCopy';
import {useInView, usePrefersReducedMotion} from '../useInView';

interface TutorFlowProps {
  copy: LandingCopy;
}

export const TutorFlow: React.FC<TutorFlowProps> = ({copy}) => {
  const reducedMotion = usePrefersReducedMotion();
  const {ref, inView} = useInView<HTMLElement>('180px 0px', 0.12, false);
  const text = copy.tutorFlow;

  return (
    <article
      ref={ref}
      aria-labelledby="tutor-flow-title"
      className={`fm-flow-card fm-gradient-border relative flex h-full flex-col rounded-[30px] border border-[var(--fm-borde)] bg-[var(--fm-superficie)] p-4 shadow-[0_30px_80px_-52px_rgba(0,0,0,0.95)] sm:p-6 ${
        !inView ? 'fm-flow-paused' : ''
      } ${reducedMotion ? 'fm-flow-settled' : ''}`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--fm-borde)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[10px] font-semibold tracking-[0.12em] text-[var(--fm-accion)] uppercase">
          <span
            className="h-1.5 w-1.5 rounded-full bg-[var(--fm-accion)]"
            aria-hidden="true"
          />
          {copy.flows.interactiveBadge}
        </span>
        <span className="inline-flex items-center rounded-full border border-[var(--border-hairline)] px-2.5 py-1 text-[10px] font-semibold tracking-[0.12em] text-[var(--fm-secundario)] uppercase">
          {copy.flows.exampleBadge}
        </span>
      </div>

      <h3
        id="tutor-flow-title"
        className="font-display mt-3 text-xl font-bold tracking-[-0.02em] text-[var(--fm-texto)] sm:text-2xl"
      >
        {text.title}
      </h3>
      <p className="mt-1.5 text-sm leading-relaxed text-[var(--fm-secundario)]">
        {text.description}
      </p>

      <div className="mt-5 flex-1 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/40 p-4 sm:p-5">
        <div className="flex justify-end">
          <div className="max-w-[94%] rounded-2xl rounded-br-md bg-[var(--fm-accion)] px-4 py-3 text-[var(--fm-tinta-accion)]">
            <p className="text-[10px] font-bold tracking-[0.1em] uppercase">
              {text.questionLabel}
            </p>
            <p className="mt-1 text-sm leading-snug font-semibold">
              <span className="fm-tutor-question fm-loop-anim inline-block align-top">
                {text.question}
              </span>
            </p>
          </div>
        </div>

        <div className="fm-tutor-thinking fm-loop-anim mt-3 flex min-h-[24px] items-center gap-2 text-xs text-[var(--fm-secundario)]">
          <span className="inline-flex items-center gap-1" aria-hidden="true">
            <span className="fm-tutor-thinking-dot fm-loop-anim h-1.5 w-1.5 rounded-full bg-[var(--fm-accion)]" />
            <span className="fm-tutor-thinking-dot fm-loop-anim h-1.5 w-1.5 rounded-full bg-[var(--fm-accion)]" />
            <span className="fm-tutor-thinking-dot fm-loop-anim h-1.5 w-1.5 rounded-full bg-[var(--fm-accion)]" />
          </span>
          <span>{text.thinking}</span>
        </div>

        <div className="mt-2 max-w-[96%] rounded-2xl rounded-bl-md border border-[var(--border-hairline)] bg-[var(--fm-superficie)] px-4 py-3">
          <p className="flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.1em] text-[var(--fm-accion)] uppercase">
            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
            {text.replyLabel}
          </p>
          <div className="mt-2 space-y-2 text-sm leading-relaxed text-[var(--fm-texto)]">
            <p className="fm-tutor-reply-1 fm-loop-anim">{text.replyLines[0]}</p>
            <p className="fm-tutor-reply-2 fm-loop-anim">{text.replyLines[1]}</p>
          </div>
        </div>
      </div>

      <div className="mt-4 rounded-2xl border border-[var(--fm-borde)] bg-[var(--bg-subtle)]/50 p-4">
        <p className="flex items-start gap-2 text-sm font-semibold text-[var(--fm-texto)]">
          <ShieldCheck
            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--fm-accion)]"
            aria-hidden="true"
          />
          <span>{text.conceptRule}</span>
        </p>
        <p className="mt-1.5 pl-6 text-xs leading-relaxed text-[var(--fm-secundario)]">
          {text.tutorNote}
        </p>
      </div>

      <div className="mt-5 border-t border-[var(--border-hairline)] pt-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <p className="flex items-start gap-2 text-xs leading-relaxed text-[var(--fm-secundario)]">
            <Info
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--fm-accion)]"
              aria-hidden="true"
            />
            <span>{text.exampleNote}</span>
          </p>
          <div className="flex shrink-0 items-center gap-2 text-[10px] font-semibold tracking-[0.12em] text-[var(--fm-secundario)] uppercase">
            <span className="fm-loop-dot" aria-hidden="true" />
            <span>{text.loopLabel}</span>
          </div>
        </div>
        <div
          className="mt-3 h-1 overflow-hidden rounded-full bg-[var(--bg-subtle)]"
          aria-hidden="true"
        >
          <div className="fm-loop-progress h-full w-full rounded-full bg-gradient-to-r from-[var(--fm-accion)] to-[var(--fm-mint)]" />
        </div>
      </div>
    </article>
  );
};
