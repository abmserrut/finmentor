import React from 'react';
import type {LanguageCode, MentorCitation} from '../../types/finance';
import {UI_COPY} from '../../services/i18nService';
import {Disclosure} from './Disclosure';

interface TutorSourcesProps {
  citations?: MentorCitation[];
  lang: LanguageCode;
}

export const TutorSources: React.FC<TutorSourcesProps> = ({citations, lang}) => {
  if (!citations || citations.length === 0) {
    return null;
  }
  const copy = UI_COPY[lang].tutor;

  return (
    <Disclosure title={copy.sources}>
      <ul className="space-y-1.5">
        {citations.map((citation, index) => {
          const details = [
            citation.sourceTitle?.trim(),
            citation.version?.trim() ? `${copy.version} ${citation.version.trim()}` : '',
            citation.effectiveDate?.trim()
              ? `${copy.effective} ${citation.effectiveDate.trim()}`
              : '',
          ].filter((item): item is string => Boolean(item));
          return (
            <li key={`${citation.id ?? citation.title}-${index}`} className="min-w-0">
              <p className="break-words text-[11px] font-semibold leading-snug text-[var(--text-primary)]">
                {citation.title}
              </p>
              {details.length > 0 && (
                <p className="mt-0.5 break-words text-[10px] leading-snug text-[var(--text-muted)]">
                  {details.join(' · ')}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </Disclosure>
  );
};
