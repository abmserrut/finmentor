import React, {useId, useMemo, useState} from 'react';
import {Info} from 'lucide-react';
import {
  computePaycheckExample,
  formatLandingMoney,
  formatLandingPercent,
  PAYCHECK_DEFAULT_MONTHLY_GROSS,
  PAYCHECK_GROSS_MAX,
  PAYCHECK_GROSS_MIN,
  PAYCHECK_GROSS_STEP,
  type PaycheckCycle,
} from '../../services/landingExamples';
import type {LandingCopy, LandingLang} from '../landingCopy';
import {useInView, usePrefersReducedMotion} from '../useInView';

interface PaycheckFlowProps {
  lang: LandingLang;
  copy: LandingCopy;
}

const CYCLE_ORDER: PaycheckCycle[] = ['semi_monthly', 'monthly'];

const DEDUCTION_ROWS: {
  key: 'socialSecurity' | 'educationalInsurance' | 'incomeTax';
  barClass: string;
}[] = [
  {key: 'socialSecurity', barClass: 'bg-[var(--fm-accion)]'},
  {key: 'educationalInsurance', barClass: 'bg-[var(--fm-mint)]'},
  {key: 'incomeTax', barClass: 'bg-[var(--fm-cautela)]'},
];

export const PaycheckFlow: React.FC<PaycheckFlowProps> = ({lang, copy}) => {
  const reducedMotion = usePrefersReducedMotion();
  const {ref, inView} = useInView<HTMLDivElement>('180px 0px', 0.12, false);
  const [cycle, setCycle] = useState<PaycheckCycle>('semi_monthly');
  const [monthlyGross, setMonthlyGross] = useState(PAYCHECK_DEFAULT_MONTHLY_GROSS);
  const sliderId = useId();

  const example = useMemo(
    () => computePaycheckExample(monthlyGross, cycle),
    [monthlyGross, cycle],
  );
  const {breakdown} = example;
  const grossPerCycle = Math.max(breakdown.grossPerCycle, 1);
  const netSharePct = Math.min(
    100,
    Math.max(0, (breakdown.netPerCycle / grossPerCycle) * 100),
  );
  const deductionBase =
    breakdown.totalDeductionsPerCycle > 0
      ? breakdown.totalDeductionsPerCycle
      : 1;

  const deductionRows = DEDUCTION_ROWS.map((row) => {
    const amount =
      row.key === 'socialSecurity'
        ? breakdown.socialSecurityPerCycle
        : row.key === 'educationalInsurance'
          ? breakdown.educationalInsurancePerCycle
          : breakdown.incomeTaxPerCycle;
    const share = Math.min(100, Math.max(0, (amount / deductionBase) * 100));
    return {...row, label: copy.paycheck[row.key], amount, share};
  });

  const extraPay = breakdown.extraPay;

  return (
    <article
      ref={ref}
      aria-labelledby="paycheck-flow-title"
      className={`fm-flow-card fm-gradient-border relative rounded-[30px] border border-[var(--fm-borde)] bg-[var(--fm-superficie)] p-4 shadow-[0_30px_80px_-52px_rgba(0,0,0,0.95)] sm:p-6 lg:p-8 ${
        !inView ? 'fm-flow-paused' : ''
      } ${reducedMotion ? 'fm-flow-settled' : ''}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--fm-borde)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[10px] font-semibold tracking-[0.12em] text-[var(--fm-accion)] uppercase">
              <span className="fm-paycheck-loop-dot" aria-hidden="true" />
              {copy.flows.liveBadge}
            </span>
            <span className="inline-flex items-center rounded-full border border-[var(--border-hairline)] px-2.5 py-1 text-[10px] font-semibold tracking-[0.12em] text-[var(--fm-secundario)] uppercase">
              {copy.flows.exampleBadge}
            </span>
          </div>
          <h3
            id="paycheck-flow-title"
            className="font-display mt-3 text-xl font-bold tracking-[-0.02em] text-[var(--fm-texto)] sm:text-2xl"
          >
            {copy.paycheck.title}
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--fm-secundario)]">
            {copy.paycheck.description}
          </p>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[0.9fr_1.1fr] lg:gap-8">
        <div className="flex flex-col rounded-[24px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 p-4 sm:p-5">
          <div
            role="group"
            aria-label={copy.paycheck.cycleLabel}
            className="grid grid-cols-2 gap-1.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--fm-canvas)]/40 p-1.5"
          >
            {CYCLE_ORDER.map((id) => {
              const active = cycle === id;
              const option = copy.paycheck.cycleOptions[id];
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCycle(id)}
                  className={`min-h-[54px] rounded-xl px-3 py-2 text-left transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--fm-accion)] ${
                    active
                      ? 'bg-[var(--fm-superficie)] text-[var(--fm-texto)] shadow-[0_8px_24px_-14px_rgba(0,0,0,0.85)] ring-1 ring-[var(--fm-borde)]'
                      : 'text-[var(--fm-secundario)] hover:text-[var(--fm-texto)]'
                  }`}
                >
                  <span className="block text-sm font-semibold">
                    {option.label}
                  </span>
                  <span className="mt-0.5 block text-[11px] leading-snug text-[var(--fm-secundario)]">
                    {option.detail}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-1 flex-col items-center justify-center py-7">
            <div className="relative flex h-48 w-48 items-center justify-center sm:h-52 sm:w-52">
              <svg
                viewBox="0 0 160 160"
                className="absolute inset-0 h-full w-full -rotate-90"
                aria-hidden="true"
              >
                <circle
                  cx="80"
                  cy="80"
                  r="58"
                  fill="none"
                  stroke="var(--bg-subtle)"
                  strokeWidth="12"
                />
                <circle
                  cx="80"
                  cy="80"
                  r="58"
                  fill="none"
                  stroke="var(--fm-mint)"
                  strokeWidth="12"
                  strokeLinecap="round"
                  pathLength={100}
                  strokeDasharray={`${netSharePct.toFixed(2)} 100`}
                />
                <circle
                  cx="80"
                  cy="80"
                  r="69"
                  fill="none"
                  stroke="var(--fm-accion)"
                  strokeWidth="2"
                  strokeLinecap="round"
                  pathLength={100}
                  strokeDasharray="100"
                  className="fm-paycheck-ring"
                  opacity="0.55"
                />
              </svg>
              <div className="relative text-center">
                <p className="font-display text-2xl leading-none font-bold tracking-tight text-[var(--fm-texto)] sm:text-3xl">
                  {formatLandingPercent(netSharePct, lang)}
                </p>
                <p className="mt-2 text-[10px] font-semibold tracking-[0.1em] text-[var(--fm-secundario)] uppercase">
                  {copy.paycheck.ringLabel}
                </p>
              </div>
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-end justify-between gap-2">
              <label
                htmlFor={sliderId}
                className="text-[11px] font-semibold tracking-[0.08em] text-[var(--fm-secundario)] uppercase"
              >
                {copy.paycheck.grossSliderLabel}
              </label>
              <output
                htmlFor={sliderId}
                className="font-mono text-sm font-semibold text-[var(--fm-texto)]"
              >
                {formatLandingMoney(
                  example.monthlyGross,
                  example.currency,
                  lang,
                )}
              </output>
            </div>
            <input
              id={sliderId}
              type="range"
              min={PAYCHECK_GROSS_MIN}
              max={PAYCHECK_GROSS_MAX}
              step={PAYCHECK_GROSS_STEP}
              value={monthlyGross}
              onChange={(event) => setMonthlyGross(Number(event.target.value))}
              aria-valuetext={formatLandingMoney(
                example.monthlyGross,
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
                {formatLandingMoney(PAYCHECK_GROSS_MIN, example.currency, lang)}
              </span>
              <span>
                {formatLandingMoney(PAYCHECK_GROSS_MAX, example.currency, lang)}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 p-4">
              <p className="text-[10px] font-semibold tracking-[0.1em] text-[var(--fm-secundario)] uppercase">
                {copy.paycheck.grossPerCycle}
              </p>
              <p className="font-display mt-1.5 text-2xl font-bold tracking-tight text-[var(--fm-texto)]">
                {formatLandingMoney(
                  breakdown.grossPerCycle,
                  example.currency,
                  lang,
                )}
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--fm-borde)] bg-[var(--fm-superficie)] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
              <p className="text-[10px] font-semibold tracking-[0.1em] text-[var(--fm-secundario)] uppercase">
                {copy.paycheck.netPerCycle}
              </p>
              <p className="font-display mt-1.5 text-2xl font-bold tracking-tight text-[var(--fm-positivo)]">
                {formatLandingMoney(
                  breakdown.netPerCycle,
                  example.currency,
                  lang,
                )}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 p-4 sm:p-5">
            <h4 className="text-[11px] font-semibold tracking-[0.12em] text-[var(--fm-secundario)] uppercase">
              {copy.paycheck.deductionsTitle}
            </h4>
            <ul className="mt-4 space-y-3.5">
              {deductionRows.map((row) => (
                <li key={row.key}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="text-[var(--fm-texto)]">{row.label}</span>
                    <span className="font-mono text-xs font-semibold text-[var(--fm-secundario)]">
                      {formatLandingMoney(row.amount, example.currency, lang)}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--fm-superficie)]">
                    <div
                      className={`fm-paycheck-fill h-full rounded-full ${row.barClass}`}
                      style={{width: `${Math.max(row.share, 1.5).toFixed(2)}%`}}
                    />
                  </div>
                </li>
              ))}
            </ul>
            <dl className="mt-4 space-y-1.5 border-t border-[var(--border-hairline)] pt-3 text-xs">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[var(--fm-secundario)]">
                  {copy.paycheck.totalDeductions}
                </dt>
                <dd className="font-mono font-semibold text-[var(--fm-texto)]">
                  {formatLandingMoney(
                    breakdown.totalDeductionsPerCycle,
                    example.currency,
                    lang,
                  )}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[var(--fm-secundario)]">
                  {copy.paycheck.effectiveRate}
                </dt>
                <dd className="font-mono font-semibold text-[var(--fm-deuda)]">
                  {formatLandingPercent(
                    breakdown.effectiveDeductionPct,
                    lang,
                  )}
                </dd>
              </div>
            </dl>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--fm-superficie)] p-4">
              <p className="text-[10px] font-semibold tracking-[0.1em] text-[var(--fm-secundario)] uppercase">
                {copy.paycheck.annualTaxableBase}
              </p>
              <p className="mt-1 font-mono text-base font-semibold text-[var(--fm-texto)]">
                {formatLandingMoney(
                  breakdown.annualTaxableBase,
                  example.currency,
                  lang,
                )}
              </p>
              <p className="mt-2 text-[11px] text-[var(--fm-secundario)]">
                {copy.paycheck.annualIncomeTax}:{' '}
                <span className="font-mono font-semibold text-[var(--fm-texto)]">
                  {formatLandingMoney(
                    breakdown.annualIncomeTax,
                    example.currency,
                    lang,
                  )}
                </span>
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--fm-superficie)] p-4">
              <p className="text-[10px] font-semibold tracking-[0.1em] text-[var(--fm-secundario)] uppercase">
                {copy.paycheck.thirteenthMonthTitle}
              </p>
              {extraPay ? (
                <dl className="mt-2 space-y-1 text-xs text-[var(--fm-secundario)]">
                  <div className="flex justify-between gap-2">
                    <dt>{copy.paycheck.thirteenthMonthGross}</dt>
                    <dd className="font-mono font-semibold text-[var(--fm-texto)]">
                      {formatLandingMoney(
                        extraPay.installmentGross,
                        example.currency,
                        lang,
                      )}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt>{copy.paycheck.thirteenthMonthNet}</dt>
                    <dd className="font-mono font-semibold text-[var(--fm-positivo)]">
                      {formatLandingMoney(
                        extraPay.installmentEstimatedNet,
                        example.currency,
                        lang,
                      )}
                    </dd>
                  </div>
                </dl>
              ) : (
                <p className="mt-2 text-xs leading-relaxed text-[var(--fm-secundario)]">
                  {copy.paycheck.noThirteenthMonth}
                </p>
              )}
              <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-2 text-[11px] text-[var(--fm-secundario)]">
                <span>{copy.paycheck.annualPaymentsLabel}</span>
                <span className="font-mono font-semibold text-[var(--fm-texto)]">
                  {breakdown.annualPaymentsCount}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6 border-t border-[var(--border-hairline)] pt-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <p className="flex items-start gap-2 text-xs leading-relaxed text-[var(--fm-secundario)]">
            <Info
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--fm-accion)]"
              aria-hidden="true"
            />
            <span>{copy.paycheck.exampleNote}</span>
          </p>
          <div className="flex shrink-0 items-center gap-2 text-[10px] font-semibold tracking-[0.12em] text-[var(--fm-secundario)] uppercase">
            <span className="fm-paycheck-loop-dot" aria-hidden="true" />
            <span>{copy.paycheck.loopLabel}</span>
          </div>
        </div>
        <div
          className="mt-3 h-1 overflow-hidden rounded-full bg-[var(--bg-subtle)]"
          aria-hidden="true"
        >
          <div className="fm-paycheck-progress h-full w-full origin-left rounded-full bg-gradient-to-r from-[var(--fm-accion)] to-[var(--fm-mint)]" />
        </div>
      </div>
    </article>
  );
};
