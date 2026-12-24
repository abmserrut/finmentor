import React, {useId, useMemo, useState} from 'react';
import {AlertTriangle, Info} from 'lucide-react';
import {
  computeDebtExample,
  DEBT_DEFAULT_EXTRA,
  DEBT_EXTRA_MAX,
  DEBT_EXTRA_MIN,
  DEBT_EXTRA_STEP,
  formatLandingMoney,
  type DebtStrategy,
} from '../../services/landingExamples';
import type {DebtSimulationPoint} from '../../services/financeService';
import type {LandingCopy, LandingLang} from '../landingCopy';
import {
  useCountUp,
  useInView,
  usePrefersReducedMotion,
} from '../useInView';

interface DebtFlowProps {
  lang: LandingLang;
  copy: LandingCopy;
}

const STRATEGY_ORDER: DebtStrategy[] = ['avalanche', 'snowball'];

const CHART_WIDTH = 360;
const CHART_HEIGHT = 170;
const CHART_PAD_X = 10;
const CHART_PAD_TOP = 14;
const CHART_PAD_BOTTOM = 16;
const CHART_PLOT_WIDTH = CHART_WIDTH - CHART_PAD_X * 2;
const CHART_PLOT_HEIGHT = CHART_HEIGHT - CHART_PAD_TOP - CHART_PAD_BOTTOM;

interface DebtChartGeometry {
  baselinePath: string;
  planPath: string;
  planEnd: {x: number; y: number};
  baselineEnd: {x: number; y: number};
  gridLines: number[];
}

function buildDebtChartGeometry(
  timeline: DebtSimulationPoint[],
  monthsToPayoff: number,
): DebtChartGeometry {
  const safeTimeline: DebtSimulationPoint[] =
    timeline.length > 0
      ? timeline
      : [{month: 0, remainingBalance: 0, baselineBalance: 0}];
  const lastPoint = safeTimeline[safeTimeline.length - 1];
  const maxMonth = Math.max(1, lastPoint?.month ?? 1);
  let maxBalance = 1;
  for (const point of safeTimeline) {
    maxBalance = Math.max(
      maxBalance,
      point.remainingBalance,
      point.baselineBalance,
    );
  }

  const toX = (month: number) =>
    CHART_PAD_X + (month / maxMonth) * CHART_PLOT_WIDTH;
  const toY = (balance: number) =>
    CHART_PAD_TOP + (1 - balance / maxBalance) * CHART_PLOT_HEIGHT;
  const toPath = (pick: (point: DebtSimulationPoint) => number) =>
    safeTimeline
      .map(
        (point, index) =>
          `${index === 0 ? 'M' : 'L'} ${toX(point.month).toFixed(2)} ${toY(
            pick(point),
          ).toFixed(2)}`,
      )
      .join(' ');

  const planEndPoint =
    safeTimeline[
      Math.min(
        safeTimeline.length - 1,
        Math.max(0, Math.round(monthsToPayoff)),
      )
    ] ?? (lastPoint as DebtSimulationPoint);
  const baselineEndPoint = lastPoint as DebtSimulationPoint;

  return {
    baselinePath: toPath((point) => point.baselineBalance),
    planPath: toPath((point) => point.remainingBalance),
    planEnd: {
      x: toX(planEndPoint.month),
      y: toY(planEndPoint.remainingBalance),
    },
    baselineEnd: {
      x: toX(baselineEndPoint.month),
      y: toY(baselineEndPoint.baselineBalance),
    },
    gridLines: [0.25, 0.5, 0.75].map(
      (ratio) => CHART_PAD_TOP + CHART_PLOT_HEIGHT * ratio,
    ),
  };
}

export const DebtFlow: React.FC<DebtFlowProps> = ({lang, copy}) => {
  const reducedMotion = usePrefersReducedMotion();
  const {ref, inView} = useInView<HTMLElement>('180px 0px', 0.12, false);
  const [strategy, setStrategy] = useState<DebtStrategy>('avalanche');
  const [extraMonthlyPayment, setExtraMonthlyPayment] = useState(
    DEBT_DEFAULT_EXTRA,
  );
  const sliderId = useId();
  const text = copy.debt;

  const example = useMemo(
    () => computeDebtExample(extraMonthlyPayment, strategy),
    [extraMonthlyPayment, strategy],
  );
  const {result} = example;
  const geometry = useMemo(
    () => buildDebtChartGeometry(result.timeline, result.monthsToPayoff),
    [result.timeline, result.monthsToPayoff],
  );

  const interestSavedCounter = useCountUp(
    result.interestSaved,
    inView,
    reducedMotion,
    1600,
  );
  const monthsSavedCounter = useCountUp(
    result.monthsSaved,
    inView,
    reducedMotion,
    1600,
  );

  const capWarningBody = text.capWarningBody.replace(
    '{balance}',
    formatLandingMoney(result.unpaidBalanceAtCap, example.currency, lang),
  );

  return (
    <article
      ref={ref}
      aria-labelledby="debt-flow-title"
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
        id="debt-flow-title"
        className="font-display mt-3 text-xl font-bold tracking-[-0.02em] text-[var(--fm-texto)] sm:text-2xl"
      >
        {text.title}
      </h3>
      <p className="mt-1.5 text-sm leading-relaxed text-[var(--fm-secundario)]">
        {text.description}
      </p>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div
          role="group"
          aria-label={text.strategyLabel}
          className="grid grid-cols-2 gap-1.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 p-1.5"
        >
          {STRATEGY_ORDER.map((id) => {
            const active = strategy === id;
            const option = text.strategyOptions[id];
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => setStrategy(id)}
                className={`min-h-[52px] rounded-xl px-2.5 py-2 text-left transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--fm-accion)] ${
                  active
                    ? 'bg-[var(--fm-superficie)] text-[var(--fm-texto)] ring-1 ring-[var(--fm-borde)]'
                    : 'text-[var(--fm-secundario)] hover:text-[var(--fm-texto)]'
                }`}
              >
                <span className="block text-xs font-semibold">
                  {option.label}
                </span>
                <span className="mt-0.5 block text-[10px] leading-snug text-[var(--fm-secundario)]">
                  {option.detail}
                </span>
              </button>
            );
          })}
        </div>

        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 px-3.5 py-3">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <label
              htmlFor={sliderId}
              className="text-[10px] font-semibold tracking-[0.08em] text-[var(--fm-secundario)] uppercase"
            >
              {text.extraSliderLabel}
            </label>
            <output
              htmlFor={sliderId}
              className="font-mono text-sm font-semibold text-[var(--fm-texto)]"
            >
              {formatLandingMoney(
                example.extraMonthlyPayment,
                example.currency,
                lang,
              )}
            </output>
          </div>
          <input
            id={sliderId}
            type="range"
            min={DEBT_EXTRA_MIN}
            max={DEBT_EXTRA_MAX}
            step={DEBT_EXTRA_STEP}
            value={extraMonthlyPayment}
            onChange={(event) =>
              setExtraMonthlyPayment(Number(event.target.value))
            }
            aria-valuetext={formatLandingMoney(
              example.extraMonthlyPayment,
              example.currency,
              lang,
            )}
            className="fm-landing-range mt-2"
          />
          <div
            aria-hidden="true"
            className="mt-1 flex justify-between font-mono text-[10px] text-[var(--fm-secundario)]"
          >
            <span>
              {formatLandingMoney(DEBT_EXTRA_MIN, example.currency, lang)}
            </span>
            <span>
              {formatLandingMoney(DEBT_EXTRA_MAX, example.currency, lang)}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-[var(--fm-borde)] bg-[var(--fm-superficie)] p-4">
          <p className="text-[10px] font-semibold tracking-[0.1em] text-[var(--fm-secundario)] uppercase">
            {text.interestSavedLabel}
          </p>
          <p className="font-display mt-1.5 text-2xl font-bold tracking-tight text-[var(--fm-positivo)]">
            {formatLandingMoney(
              interestSavedCounter,
              example.currency,
              lang,
            )}
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--fm-borde)] bg-[var(--fm-superficie)] p-4">
          <p className="text-[10px] font-semibold tracking-[0.1em] text-[var(--fm-secundario)] uppercase">
            {text.monthsSavedLabel}
          </p>
          <p className="font-display mt-1.5 text-2xl font-bold tracking-tight text-[var(--fm-positivo)]">
            {Math.round(monthsSavedCounter)} {text.monthsUnit}
          </p>
        </div>
      </div>

      <div className="mt-4 flex-1 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/40 p-3.5 sm:p-4">
        <svg
          viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
          className="h-auto w-full overflow-hidden"
          role="img"
          aria-label={text.chartAriaLabel}
        >
          {geometry.gridLines.map((y) => (
            <line
              key={y}
              x1={CHART_PAD_X}
              x2={CHART_WIDTH - CHART_PAD_X}
              y1={y}
              y2={y}
              className="fm-debt-grid-line"
            />
          ))}
          <path
            d={geometry.baselinePath}
            pathLength={100}
            className="fm-debt-line fm-debt-line--baseline fm-loop-anim"
          />
          <path
            d={geometry.planPath}
            pathLength={100}
            className="fm-debt-line fm-debt-line--plan fm-loop-anim"
          />
          <path
            d={geometry.planPath}
            pathLength={100}
            className="fm-debt-beam fm-loop-anim"
          />
          <circle
            cx={geometry.baselineEnd.x}
            cy={geometry.baselineEnd.y}
            r={3.2}
            fill="var(--fm-deuda)"
          />
          <circle
            cx={geometry.planEnd.x}
            cy={geometry.planEnd.y}
            r={4}
            fill="var(--fm-positivo)"
            className="fm-debt-end-dot fm-loop-anim"
          />
        </svg>

        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] text-[var(--fm-secundario)]">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-1.5 w-4 rounded-full bg-[var(--fm-deuda)]"
              aria-hidden="true"
            />
            {text.baselineLegend}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-1.5 w-4 rounded-full bg-[var(--fm-positivo)]"
              aria-hidden="true"
            />
            {text.planLegend}
          </span>
        </div>

        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-[var(--border-hairline)] pt-3 text-[11px]">
          <div>
            <dt className="text-[var(--fm-secundario)]">
              {text.payoffWithPlanLabel}
            </dt>
            <dd className="mt-0.5 font-mono font-semibold text-[var(--fm-texto)]">
              {result.monthsToPayoff} {text.monthsUnit}
            </dd>
          </div>
          <div>
            <dt className="text-[var(--fm-secundario)]">
              {text.baselinePayoffLabel}
            </dt>
            <dd className="mt-0.5 font-mono font-semibold text-[var(--fm-texto)]">
              {result.baselineMonths} {text.monthsUnit}
            </dd>
          </div>
          <div>
            <dt className="text-[var(--fm-secundario)]">
              {text.baselineInterestLabel}
            </dt>
            <dd className="mt-0.5 font-mono font-semibold text-[var(--fm-deuda)]">
              {formatLandingMoney(
                result.baselineInterest,
                example.currency,
                lang,
              )}
            </dd>
          </div>
          <div>
            <dt className="text-[var(--fm-secundario)]">
              {text.planInterestLabel}
            </dt>
            <dd className="mt-0.5 font-mono font-semibold text-[var(--fm-positivo)]">
              {formatLandingMoney(
                result.totalInterestPaid,
                example.currency,
                lang,
              )}
            </dd>
          </div>
        </dl>

        {result.maxMonthsReached && (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2 rounded-xl border border-[var(--fm-cautela)] bg-[var(--fm-superficie)] p-3 text-[11px] leading-relaxed"
          >
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--fm-cautela)]"
              aria-hidden="true"
            />
            <div>
              <p className="font-semibold text-[var(--fm-cautela)]">
                {text.capWarningTitle}
              </p>
              <p className="mt-1 text-[var(--fm-secundario)]">
                {capWarningBody}
              </p>
            </div>
          </div>
        )}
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
