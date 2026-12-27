import React, {useCallback, useEffect, useId, useRef, useState} from 'react';
import {ChevronDown, Send, Sparkles} from 'lucide-react';
import type {LanguageCode, MentorMode} from '../types/finance';
import type {ContextualTutorPrompt} from '../services/mentorService';
import {UI_COPY} from '../services/i18nService';

interface TutorComposerProps {
  inputId: string;
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  loading: boolean;
  lang: LanguageCode;
  placeholder: string;
  suggestions: ContextualTutorPrompt[];
  onSelectSuggestion: (prompt: string, mode: MentorMode) => void;
  onReviewOffer: () => void;
  onOpenGlossary?: () => void;
  onOpenPrivacy?: () => void;
  className?: string;
}

export const TutorComposer: React.FC<TutorComposerProps> = ({
  inputId,
  inputRef,
  value,
  onChange,
  onSubmit,
  loading,
  lang,
  placeholder,
  suggestions,
  onSelectSuggestion,
  onReviewOffer,
  onOpenGlossary,
  onOpenPrivacy,
  className = '',
}) => {
  const copy = UI_COPY[lang].tutor;
  const [menuOpen, setMenuOpen] = useState(false);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const menuWrapRef = useRef<HTMLDivElement | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  const menuPanelId = useId();

  const closeMenu = useCallback(() => {
    setMenuOpen(false);
    setSuggestionsOpen(false);
  }, []);

  useEffect(() => {
    const node = inputRef.current;
    if (!node) return;
    if (!value) {
      node.style.height = '';
      return;
    }
    node.style.height = 'auto';
    node.style.height = `${Math.min(node.scrollHeight, 120)}px`;
  }, [inputRef, value]);

  useEffect(() => {
    if (!menuOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (menuWrapRef.current && !menuWrapRef.current.contains(event.target as Node)) {
        closeMenu();
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        closeMenu();
        menuButtonRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [closeMenu, menuOpen]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) {
      return;
    }
    event.preventDefault();
    if (!loading && value.trim()) {
      onSubmit();
    }
  };

  const handleFormSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!loading && value.trim()) {
      onSubmit();
    }
  };

  const handleSelectSuggestion = (prompt: ContextualTutorPrompt) => {
    if (loading) return;
    closeMenu();
    onSelectSuggestion(prompt[lang], prompt.mode);
  };

  return (
    <div
      className={`border-t border-[var(--border-hairline)] px-4 py-3 sm:px-5 ${className}`}
    >
      <form onSubmit={handleFormSubmit} className="flex min-w-0 items-end gap-1.5">
        <label htmlFor={inputId} className="sr-only">
          {lang === 'es'
            ? 'Escribe tu pregunta para el tutor'
            : 'Write your question for the tutor'}
        </label>
        <textarea
          ref={inputRef}
          id={inputId}
          rows={1}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="max-h-[120px] min-h-[44px] min-w-0 flex-1 resize-none rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-3 text-sm leading-snug text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus-visible:outline-2 focus-visible:outline-[var(--accent-emerald)]"
        />

        <div ref={menuWrapRef} className="relative shrink-0">
          <button
            ref={menuButtonRef}
            type="button"
            aria-label={copy.menu}
            title={copy.menu}
            aria-expanded={menuOpen}
            aria-controls={menuPanelId}
            onClick={() => {
              setMenuOpen((open) => {
                if (open) setSuggestionsOpen(false);
                return !open;
              });
            }}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-2xl text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </button>

          {menuOpen && (
            <div
              id={menuPanelId}
              className="absolute bottom-full right-0 z-30 mb-2 w-64 max-w-[calc(100vw-2.5rem)] rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5 shadow-lg"
            >
              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  closeMenu();
                  onReviewOffer();
                }}
                className="flex min-h-[40px] w-full min-w-0 items-center rounded-xl px-2.5 py-2 text-left text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-emerald)] disabled:opacity-50"
              >
                {copy.reviewOffer}
              </button>

              <button
                type="button"
                aria-expanded={suggestionsOpen}
                onClick={() => setSuggestionsOpen((open) => !open)}
                className="flex min-h-[40px] w-full min-w-0 items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-emerald)]"
              >
                <span>{copy.suggestions}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${
                    suggestionsOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {suggestionsOpen && (
                <div className="mt-1 flex min-w-0 flex-col gap-1 border-t border-[var(--border-hairline)] pt-1.5">
                  {suggestions.slice(0, 3).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      disabled={loading}
                      onClick={() => handleSelectSuggestion(item)}
                      className="min-h-[36px] w-full min-w-0 break-words rounded-lg px-2.5 py-2 text-left text-[11px] font-medium leading-snug text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-emerald)] disabled:opacity-50"
                    >
                      {item[lang]}
                    </button>
                  ))}
                </div>
              )}

              {(onOpenGlossary || onOpenPrivacy) && (
                <div className="mt-1 flex min-w-0 flex-wrap items-center gap-1 border-t border-[var(--border-hairline)] pt-1.5">
                  {onOpenGlossary && (
                    <button
                      type="button"
                      onClick={() => {
                        closeMenu();
                        onOpenGlossary();
                      }}
                      className="min-h-[36px] rounded-lg px-2.5 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-emerald)]"
                    >
                      {copy.glossary}
                    </button>
                  )}
                  {onOpenPrivacy && (
                    <button
                      type="button"
                      onClick={() => {
                        closeMenu();
                        onOpenPrivacy();
                      }}
                      className="min-h-[36px] rounded-lg px-2.5 text-[11px] font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-emerald)]"
                    >
                      {copy.privacy}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={loading || !value.trim()}
          aria-label={lang === 'es' ? 'Enviar pregunta' : 'Send question'}
          className="fm-btn-gradient inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-2xl px-3.5 text-xs font-semibold disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
        </button>
      </form>
    </div>
  );
};
