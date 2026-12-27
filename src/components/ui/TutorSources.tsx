import React, {useId, useState} from 'react';
import {ChevronDown} from 'lucide-react';
import type {LanguageCode, MentorCitation} from '../../types/finance';
import {UI_COPY} from '../../services/i18nService';

interface TutorSourcesProps {
  citations?: MentorCitation[];
  lang: LanguageCode;
}

export const TutorSources: React.FC<TutorSourcesProps> = ({citations, lang}) => {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  if (!citations || citations.length === 0) {
    return null;
  }
  const copy = UI_COPY[lang].tutor;

  return (
    <div className="min-w-0">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((current) => !current)}
        className="inline-flex min-h-[32px] items-center gap-1 rounded-md px-0.5 text-[11px] font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
      >
        <span>{copy.sources}</span>
        <ChevronDown
          className={`h-3 w-3 shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>
      {open && (
        <ul id={panelId} className="mt-1 space-y-1.5 pl-0.5">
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
      )}
    </div>
  );
};
