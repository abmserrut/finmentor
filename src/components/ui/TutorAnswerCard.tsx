import React from 'react';
import type {LanguageCode, MentorResponse} from '../../types/finance';
import {UI_COPY} from '../../services/i18nService';
import {formatTutorText} from '../../services/tutorTextFormat';
import {InlineNotice} from './InlineNotice';
import {TutorSources} from './TutorSources';

interface TutorAnswerCardProps {
  response: MentorResponse;
  lang: LanguageCode;
  footer?: React.ReactNode;
  className?: string;
}

const DISCLAIMER_LINE_PATTERN = /^(?:orientaci[oó]n educativa solamente|educational guidance only)\b/i;

function normalizeTakeaways(response: MentorResponse): string[] {
  const answer = formatTutorText(response.answer).trim();
  const mathHighlight = formatTutorText(response.mathHighlight).trim();
  const seen = new Set<string>();
  const result: string[] = [];
  for (const rawItem of response.keyTakeaways) {
    const item = formatTutorText(rawItem)
      .trim()
      .replace(/^[-*\u2022]\s*/, '');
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
  footer,
  className = '',
}) => {
  const copy = UI_COPY[lang].tutor;
  const answer = formatTutorText(response.answer).trim();
  const mathHighlight = formatTutorText(response.mathHighlight).trim();
  const showMathHighlight =
    Boolean(mathHighlight) &&
    mathHighlight !== answer &&
    !answer.includes(mathHighlight);
  const takeaways = normalizeTakeaways(response);
  const warningFlag = response.warningFlag?.trim();

  return (
    <div className={`min-w-0 space-y-2 ${className}`}>
      <p className="whitespace-pre-line break-words text-sm leading-relaxed text-[var(--text-primary)]">
        {answer}
      </p>

      {response.source === 'offline_deterministic' && (
        <p className="text-[11px] font-medium text-[var(--text-muted)]">
          {copy.offlineAnswer}
        </p>
      )}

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
