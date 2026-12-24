import React, {useMemo} from 'react';
import {Info} from 'lucide-react';
import {
  computeEnvelopeExample,
  computeSavingsGoalExample,
  formatLandingMoney,
  formatLandingPercent,
} from '../../services/landingExamples';
import type {EnvelopeAlert} from '../../services/financeService';
import type {
  EnvelopeExampleCategory,
  LandingCopy,
  LandingLang,
} from '../landingCopy';
import {
  useCountUp,
  useInView,
  usePrefersReducedMotion,
} from '../useInView';

interface EnvelopesFlowProps {
  lang: LandingLang;
  copy: LandingCopy;
}

const ALERT_TEXT_CLASS: Record<EnvelopeAlert['alertLevel'], string> = {
  ok: 'text-[var(--fm-accion)]',
  warning_80: 'text-[var(--fm-cautela)]',
  exceeded_100: 'text-[var(--fm-deuda)]',
};

const ALERT_BAR_CLASS: Record<EnvelopeAlert['alertLevel'], string> = {
  ok: 'bg-[var(--fm-accion)]',
  warning_80: 'bg-[var(--fm-cautela)]',
  exceeded_100: 'bg-[var(--fm-deuda)]',
};

export const EnvelopesFlow: React.FC<EnvelopesFlowProps> = ({lang, copy}) => {
  const reducedMotion = usePrefersReducedMotion();
  const {ref, inView} = useInView<HTMLElement>('180px 0px', 0.12, false);
  const text = copy.envelopesFlow;

  const envelopeExample = useMemo(() => computeEnvelopeExample(), []);
  const savingsExample = useMemo(() => computeSavingsGoalExample(), []);
  const goalPercentCounter = useCountUp(
    savingsExample.progress.pctComplete,
    inView,
    reducedMotion,
    1600,
  );
  const goalScale = Math.min(
    1,
    Math.max(0, savingsExample.progress.pctComplete / 100),
  );

  return (
    <article
      ref={ref}
      aria-labelledby="envelopes-flow-title"
      className={`fm-flow-card fm-gradient-border relative flex h-full flex-col rounded-[30px] border border-[var(--fm-borde)] bg-[var(--fm-superficie)] p-4 shadow-[0_30px_80px_-52px_rgba(0,0,0,0.95)] sm:p-6 ${
        !inView ? 'fm-flow-paused' : ''
      } ${reducedMotion ? 'fm-flow-settled' : ''}`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--fm-borde)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[10px] font-semibold tracking-[0.12em] text-[var(--fm-accion)] uppercase">
          <span className="fm-loop-dot" aria-hidden="true" />
          {copy.flows.liveBadge}
        </span>
        <span className="inline-flex items-center rounded-full border border-[var(--border-hairline)] px-2.5 py-1 text-[10px] font-semibold tracking-[0.12em] text-[var(--fm-secundario)] uppercase">
          {copy.flows.exampleBadge}
        </span>
      </div>

      <h3
        id="envelopes-flow-title"
        className="font-display mt-3 text-xl font-bold tracking-[-0.02em] text-[var(--fm-texto)] sm:text-2xl"
      >
        {text.title}
      </h3>
      <p className="mt-1.5 text-sm leading-relaxed text-[var(--fm-secundario)]">
        {text.description}
      </p>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-[11px] font-semibold tracking-[0.12em] text-[var(--fm-secundario)] uppercase">
          {text.periodLabel}
        </h4>
        <span className="inline-flex items-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 font-mono text-[11px] font-semibold text-[var(--fm-texto)]">
          {envelopeExample.period}
        </span>
      </div>

      <ul className="mt-3 space-y-2.5">
        {envelopeExample.alerts.map((alert) => {
          const label =
            text.envelopeLabels[alert.category as EnvelopeExampleCategory];
          const scale = Math.min(1, Math.max(0, alert.pctUsed / 100));
          return (
            <li
              key={alert.category}
              className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--fm-superficie)] p-3.5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[var(--fm-texto)]">
                    {label}
                  </p>
                  <p className="mt-1 flex flex-wrap items-baseline gap-1 text-[11px] text-[var(--fm-secundario)]">
                    <span>{text.rowSpentLabel}</span>
                    <span className="font-mono font-semibold text-[var(--fm-texto)]">
                      {formatLandingMoney(
                        alert.spent,
                        envelopeExample.currency,
                        lang,
                      )}
                    </span>
                    <span>{text.ofLabel}</span>
                    <span className="font-mono font-semibold text-[var(--fm-texto)]">
                      {formatLandingMoney(
                        alert.monthlyLimit,
                        envelopeExample.currency,
                        lang,
                      )}
                    </span>
                  </p>
                </div>
                <div className="text-right">
                  <p
                    className={`text-[11px] font-semibold ${
                      ALERT_TEXT_CLASS[alert.alertLevel]
                    }`}
                  >
                    {text.alerts[alert.alertLevel]}
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-[var(--fm-secundario)]">
                    {formatLandingPercent(alert.pctUsed, lang)}
                  </p>
                </div>
              </div>
              <div
                className="mt-2.5 h-2 overflow-hidden rounded-full bg-[var(--bg-subtle)]"
                aria-hidden="true"
              >
                <div
                  className={`fm-envelope-bar fm-loop-anim h-full w-full origin-left rounded-full ${
                    ALERT_BAR_CLASS[alert.alertLevel]
                  }`}
                  style={{'--fm-bar-scale': scale.toFixed(3)} as React.CSSProperties}
                />
              </div>
            </li>
          );
        })}
      </ul>

      <div className="mt-5 flex-1 rounded-2xl border border-[var(--border-hairline)] bg-[var(--fm-superficie)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-[11px] font-semibold tracking-[0.12em] text-[var(--fm-secundario)] uppercase">
            {text.savingsTitle}
          </h4>
          <span
            className={`inline-flex items-center rounded-full border border-[var(--border-hairline)] px-2.5 py-1 text-[10px] font-semibold ${
              savingsExample.progress.completed
                ? 'text-[var(--fm-positivo)]'
                : 'text-[var(--fm-accion)]'
            }`}
          >
            {savingsExample.progress.completed
              ? text.goalReachedLabel
              : text.goalInProgressLabel}
          </span>
        </div>

        <p className="font-display mt-3 text-lg font-semibold tracking-[-0.01em] text-[var(--fm-texto)]">
          {text.savingsGoalTitle}
        </p>

        <div className="mt-2 flex items-end justify-between gap-3">
          <div>
            <p className="font-display text-4xl leading-none font-bold tracking-tight text-[var(--fm-positivo)]">
              {formatLandingPercent(goalPercentCounter, lang)}
            </p>
            <p className="mt-2 text-[10px] font-semibold tracking-[0.1em] text-[var(--fm-secundario)] uppercase">
              {text.savedOfTargetLabel}
            </p>
          </div>
          <p className="text-right font-mono text-[11px] leading-relaxed text-[var(--fm-secundario)]">
            {formatLandingMoney(
              savingsExample.goal.currentAmount,
              savingsExample.currency,
              lang,
            )}
            <br />
            {formatLandingMoney(
              savingsExample.goal.targetAmount,
              savingsExample.currency,
              lang,
            )}
          </p>
        </div>

        <div
          className="mt-3 h-2.5 overflow-hidden rounded-full bg-[var(--bg-subtle)]"
          aria-hidden="true"
        >
          <div
            className="fm-envelope-bar fm-loop-anim h-full w-full origin-left rounded-full bg-gradient-to-r from-[var(--fm-accion)] to-[var(--fm-positivo)]"
            style={{'--fm-bar-scale': goalScale.toFixed(4)} as React.CSSProperties}
          />
        </div>

        <dl className="mt-3 flex items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-3 text-xs">
          <dt className="text-[var(--fm-secundario)]">
            {text.remainingLabel}
          </dt>
          <dd className="font-mono font-semibold text-[var(--fm-texto)]">
            {formatLandingMoney(
              savingsExample.progress.remaining,
              savingsExample.currency,
              lang,
            )}
          </dd>
        </dl>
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
