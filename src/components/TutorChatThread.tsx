import React, {useEffect, useRef} from 'react';
import type {LanguageCode, MentorMode} from '../types/finance';
import type {ContextualTutorPrompt} from '../services/mentorService';
import type {TutorExchange} from '../services/tutorSessionService';
import {UI_COPY} from '../services/i18nService';
import {TutorCompassIcon} from './BrandLogo';
import {InlineNotice} from './ui/InlineNotice';
import {TutorAnswerCard} from './ui/TutorAnswerCard';

interface TutorEmptyStateProps {
  lang: LanguageCode;
  greeting?: string;
  suggestions: ContextualTutorPrompt[];
  suggestionsId: string;
  suggestionsLabel?: string;
  disabled?: boolean;
  children?: React.ReactNode;
  onSelect: (prompt: string, mode: MentorMode) => void;
}

export const TutorEmptyState: React.FC<TutorEmptyStateProps> = ({
  lang,
  greeting,
  suggestions,
  suggestionsId,
  suggestionsLabel,
  disabled = false,
  children,
  onSelect,
}) => {
  const copy = UI_COPY[lang].tutor;

  return (
    <div id={suggestionsId} className="flex min-w-0 flex-col gap-3 py-1">
      <p className="text-sm font-medium leading-relaxed text-[var(--text-primary)]">
        {greeting ?? copy.emptyGreeting}
      </p>
      {children}
      {suggestions.length > 0 && suggestionsLabel && (
        <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
          {suggestionsLabel}
        </p>
      )}
      <div className="flex min-w-0 flex-col gap-1.5">
        {suggestions.slice(0, 3).map((item) => (
          <button
            key={item.id}
            type="button"
            disabled={disabled}
            onClick={() => onSelect(item[lang], item.mode)}
            className="min-h-[40px] w-full min-w-0 break-words rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-left text-xs font-medium leading-snug text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-emerald)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)] disabled:opacity-50"
          >
            {item[lang]}
          </button>
        ))}
      </div>
    </div>
  );
};

interface TutorChatThreadProps {
  exchanges: TutorExchange[];
  pendingQuestion: string | null;
  lang: LanguageCode;
  requestError: string;
  ariaLabel: string;
  emptyState: React.ReactNode;
  renderExchangeFooter?: (exchange: TutorExchange) => React.ReactNode;
  className?: string;
}

export const TutorChatThread: React.FC<TutorChatThreadProps> = ({
  exchanges,
  pendingQuestion,
  lang,
  requestError,
  ariaLabel,
  emptyState,
  renderExchangeFooter,
  className = '',
}) => {
  const copy = UI_COPY[lang].tutor;
  const scrollRef = useRef<HTMLElement | null>(null);
  const hasMessages = exchanges.length > 0 || pendingQuestion !== null;

  useEffect(() => {
    const node = scrollRef.current;
    if (!node || !hasMessages) return;
    node.scrollTop = node.scrollHeight;
  }, [exchanges.length, hasMessages, pendingQuestion]);

  return (
    <section
      ref={scrollRef}
      role="region"
      aria-label={ariaLabel}
      className={`min-w-0 overflow-y-auto overscroll-contain ${className}`}
    >
      <div className="flex min-w-0 flex-col gap-4">
        {hasMessages ? (
          <>
            {exchanges.map((exchange) => (
              <article key={exchange.id} className="min-w-0 space-y-2.5">
                <div className="flex min-w-0 justify-end">
                  <p className="max-w-[88%] whitespace-pre-line break-words rounded-2xl rounded-br-md bg-[var(--accent-emerald-soft)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--text-primary)]">
                    {exchange.question}
                  </p>
                </div>
                <div className="flex min-w-0 items-start gap-2.5">
                  <TutorCompassIcon size={18} className="mt-1 hidden shrink-0 sm:block" />
                  <div className="min-w-0 flex-1">
                    <TutorAnswerCard
                      response={exchange.response}
                      lang={lang}
                      footer={renderExchangeFooter?.(exchange)}
                    />
                  </div>
                </div>
              </article>
            ))}

            {pendingQuestion && (
              <>
                <div className="flex min-w-0 justify-end">
                  <p className="max-w-[88%] whitespace-pre-line break-words rounded-2xl rounded-br-md bg-[var(--accent-emerald-soft)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--text-primary)]">
                    {pendingQuestion}
                  </p>
                </div>
                <div className="flex min-w-0 items-start gap-2.5">
                  <TutorCompassIcon size={18} className="mt-1 hidden shrink-0 sm:block" />
                  <div
                    role="status"
                    aria-live="polite"
                    className="inline-flex min-w-0 items-center gap-2 rounded-2xl rounded-tl-md bg-[var(--bg-subtle)] px-3.5 py-2.5 text-[var(--text-secondary)]"
                  >
                    <span className="inline-flex items-center gap-1" aria-hidden="true">
                      <span className="fm-typing-dot" />
                      <span className="fm-typing-dot" />
                      <span className="fm-typing-dot" />
                    </span>
                    <span className="text-xs font-medium">{copy.thinking}</span>
                  </div>
                </div>
              </>
            )}
          </>
        ) : (
          emptyState
        )}

        {requestError && (
          <InlineNotice tone="error" role="alert">
            {requestError}
          </InlineNotice>
        )}
      </div>
    </section>
  );
};
