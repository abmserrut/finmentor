import React from 'react';
import {
  CheckCircle2,
  FileSpreadsheet,
  Info,
  ScanLine,
  ShieldCheck,
} from 'lucide-react';
import {formatLandingMoney} from '../../services/landingExamples';
import type {LandingCopy, LandingLang} from '../landingCopy';
import {useInView, usePrefersReducedMotion} from '../useInView';

interface ImportFlowProps {
  lang: LandingLang;
  copy: LandingCopy;
}

export const ImportFlow: React.FC<ImportFlowProps> = ({lang, copy}) => {
  const reducedMotion = usePrefersReducedMotion();
  const {ref, inView} = useInView<HTMLElement>('180px 0px', 0.12, false);
  const text = copy.importFlow;

  return (
    <article
      ref={ref}
      aria-labelledby="import-flow-title"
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
        id="import-flow-title"
        className="font-display mt-3 text-xl font-bold tracking-[-0.02em] text-[var(--fm-texto)] sm:text-2xl"
      >
        {text.title}
      </h3>
      <p className="mt-1.5 text-sm leading-relaxed text-[var(--fm-secundario)]">
        {text.description}
      </p>

      <ol className="mt-4 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {text.steps.map((step, index) => (
          <li
            key={step}
            className="flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 px-2 py-1.5 text-[10px] leading-snug font-semibold text-[var(--fm-secundario)]"
          >
            <span className="font-mono text-[10px] text-[var(--fm-accion)]">
              {String(index + 1).padStart(2, '0')}
            </span>
            <span>{step}</span>
          </li>
        ))}
      </ol>

      <div className="mt-5 grid flex-1 gap-4 sm:grid-cols-[0.95fr_1.05fr]">
        <div className="relative overflow-hidden rounded-2xl border border-dashed border-[var(--fm-borde)] bg-[var(--bg-subtle)]/50 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-semibold tracking-[0.1em] text-[var(--fm-secundario)] uppercase">
            <span>{text.dropLabel}</span>
            <span className="inline-flex items-center gap-1">
              <ScanLine className="h-3.5 w-3.5" aria-hidden="true" />
              {text.scanLabel}
            </span>
          </div>

          <span className="fm-import-scan fm-loop-anim" aria-hidden="true" />

          <div className="fm-import-file fm-loop-anim relative mt-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--fm-superficie)] p-3.5">
            <div className="flex items-start gap-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--fm-accion)]">
                <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="font-mono text-xs font-semibold break-words text-[var(--fm-texto)]">
                  {text.fileName}
                </p>
                <p className="mt-1 text-[11px] leading-snug text-[var(--fm-secundario)]">
                  {text.fileMeta}
                </p>
              </div>
            </div>

            <div className="mt-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/40 px-3 py-2">
              <p className="text-[10px] font-semibold tracking-[0.1em] text-[var(--fm-secundario)] uppercase">
                {text.accountLabel}
              </p>
              <div className="mt-1 grid font-mono text-xs text-[var(--fm-texto)]">
                <span className="fm-import-original fm-loop-anim col-start-1 row-start-1">
                  {text.accountOriginal}
                </span>
                <span className="fm-import-redacted fm-loop-anim col-start-1 row-start-1">
                  {text.accountRedacted}
                </span>
              </div>
            </div>

            <div className="fm-import-stamp fm-loop-anim mt-3 inline-flex items-center gap-1.5 rounded-lg border border-[var(--fm-deuda)] px-2.5 py-1 text-[10px] font-bold tracking-[0.08em] text-[var(--fm-deuda)] uppercase">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              {text.discardStamp}
            </div>
          </div>

          <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-[var(--fm-secundario)]">
            <ShieldCheck
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--fm-accion)]"
              aria-hidden="true"
            />
            <span>{text.localBadge}</span>
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/40 p-3.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h4 className="text-[11px] font-semibold tracking-[0.12em] text-[var(--fm-secundario)] uppercase">
              {text.rowsTitle}
            </h4>
            <span className="text-[10px] font-semibold text-[var(--fm-positivo)]">
              {text.rowsNote}
            </span>
          </div>

          <ul className="mt-3 space-y-2">
            {text.sampleRows.map((row) => (
              <li
                key={row.name}
                className="fm-import-row fm-loop-anim flex items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--fm-superficie)] px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="text-xs leading-snug font-semibold break-words text-[var(--fm-texto)]">
                    {row.name}
                  </p>
                  <p className="mt-0.5 text-[10px] font-semibold tracking-[0.08em] text-[var(--fm-accion)] uppercase">
                    {row.category}
                  </p>
                </div>
                <span className="shrink-0 font-mono text-xs font-semibold text-[var(--fm-texto)]">
                  {formatLandingMoney(row.amount, 'USD', lang)}
                </span>
              </li>
            ))}
          </ul>

          <p className="mt-3 text-[11px] leading-relaxed text-[var(--fm-secundario)]">
            {text.discardNote}
          </p>
        </div>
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
