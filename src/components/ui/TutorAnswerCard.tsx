import React from 'react';
import type {LanguageCode, MentorResponse} from '../../types/finance';
import {UI_COPY} from '../../services/i18nService';
import {InlineNotice} from './InlineNotice';
import {TutorSources} from './TutorSources';

interface TutorAnswerCardProps {
  response: MentorResponse;
  lang: LanguageCode;
  question?: string;
  footer?: React.ReactNode;
  className?: string;
}

const DISCLAIMER_LINE_PATTERN = /^(?:orientaci[oó]n educativa solamente|educational guidance only)\b/i;

function normalizeTakeaways(response: MentorResponse): string[] {
  const answer = response.answer.trim();
  const mathHighlight = response.mathHighlight.trim();
  const seen = new Set<string>();
  const result: string[] = [];
  for (const rawItem of response.keyTakeaways) {
    const item = rawItem.trim().replace(/^[-*\u2022]\s*/, '');
    if (!item || item === answer || item === mathHighlight) continue;
    if (DISCLAIMER_LINE_PATTERN.test(item)) continue;
    const key = item.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(item);
  }
  return result;
}

export const TutorAnswerCard: React.FC<TutorAnswerCardProps> = ({
  response,
  lang,
  question,
  footer,
  className = '',
}) => {
  const copy = UI_COPY[lang].tutor;
  const answer = response.answer.trim();
  const mathHighlight = response.mathHighlight.trim();
  const showMathHighlight =
    Boolean(mathHighlight) &&
    mathHighlight !== answer &&
    !answer.includes(mathHighlight);
  const takeaways = normalizeTakeaways(response);
  const warningFlag = response.warningFlag?.trim();
  const sourceLabel =
    response.source === 'gemini_api' ? copy.onlineAnswer : copy.offlineAnswer;

  return (
    <div
      className={`min-w-0 space-y-2.5 rounded-xl bg-[var(--bg-canvas)] p-3 sm:p-4 ${className}`}
    >
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-x-3 gap-y-1">
        <p className="text-[11px] font-semibold text-[var(--accent-emerald)]">{sourceLabel}</p>
        {question && (
          <p className="min-w-0 break-words text-[11px] font-medium text-[var(--text-muted)]">
            &ldquo;{question}&rdquo;
          </p>
        )}
      </div>

      <p className="whitespace-pre-line break-words text-sm leading-relaxed text-[var(--text-primary)]">
        {answer}
      </p>

      {showMathHighlight && (
        <p className="break-words rounded-lg bg-[var(--accent-emerald-soft)] px-3 py-2 font-mono text-[11px] font-semibold leading-relaxed tabular-nums text-[var(--accent-emerald)]">
          {mathHighlight}
        </p>
      )}

      {takeaways.length > 0 && (
        <ul className="list-disc space-y-1 pl-4 text-[11px] leading-relaxed text-[var(--text-secondary)]">
          {takeaways.map((item, index) => (
            <li key={`${index}-${item}`} className="break-words tabular-nums">
              {item}
            </li>
          ))}
        </ul>
      )}

      {warningFlag && (
        <InlineNotice tone="warning" role="status">
          {warningFlag}
        </InlineNotice>
      )}

      <TutorSources citations={response.citations} lang={lang} />

      {footer && (
        <div className="flex min-w-0 items-center gap-1.5 border-t border-[var(--border-hairline)] pt-2">
          {footer}
        </div>
      )}
    </div>
  );
};
