import React, {useEffect, useRef} from 'react';
import {createPortal} from 'react-dom';
import {ArrowUpRight, SquarePen, X} from 'lucide-react';
import type {AppState, MentorMode, WorkspaceTab} from '../types/finance';
import {UI_COPY} from '../services/i18nService';
import {
  getContextualTutorPrompts,
} from '../services/mentorService';
import {
  getCountryPayrollPreset,
  getEffectiveAnnualPayments,
  getProfileCountryCode,
} from '../services/payrollService';
import {TutorCompassIcon} from './BrandLogo';
import {TutorChatThread, TutorEmptyState} from './TutorChatThread';
import {TutorComposer} from './TutorComposer';
import {useDialog} from '../hooks/useDialog';
import {useTutorConversation} from '../hooks/useTutorConversation';
import type {TutorExchange} from '../services/tutorSessionService';

interface TutorDrawerProps {
  state: AppState;
  activeTab: WorkspaceTab;
  isOpen: boolean;
  hideTrigger?: boolean;
  prefilledQuestion?: {text: string; nonce: number} | null;
  exchanges: TutorExchange[];
  activeMode: MentorMode;
  onSetActiveMode: (mode: MentorMode) => void;
  onAddExchange: (exchange: TutorExchange) => void;
  onClearHistory: () => void;
  floatingTutorVisible: boolean;
  onOpen: () => void;
  onClose: () => void;
  onSetFloatingTutorVisible: (visible: boolean) => void;
  onOpenGlossary: () => void;
  onOpenWorkspace: (draftQuestion?: string) => void;
  onOpenPrivacy: () => void;
}

export const TutorDrawer: React.FC<TutorDrawerProps> = ({
  state,
  activeTab,
  isOpen,
  hideTrigger = false,
  prefilledQuestion,
  exchanges,
  activeMode,
  onSetActiveMode,
  onAddExchange,
  onClearHistory,
  floatingTutorVisible,
  onOpen,
  onClose,
  onSetFloatingTutorVisible,
  onOpenGlossary,
  onOpenWorkspace,
  onOpenPrivacy,
}) => {
  const {profile} = state;
  const lang = profile.language;
  const copy = UI_COPY[lang];
  const activeCountry = getProfileCountryCode(profile);
  const countryPreset = getCountryPayrollPreset(activeCountry);
  const annualPayments = profile.payroll
    ? getEffectiveAnnualPayments(profile.payroll)
    : countryPreset.defaultAnnualPayments;
  const offline =
    !profile.privacySettings.aiEnabled || profile.privacySettings.localOnly;

  const {
    question,
    setQuestion,
    pendingQuestion,
    loading,
    requestError,
    runPrompt,
    submitQuestion,
    startNewChat,
    chronologicalExchanges,
    hasMessages,
  } = useTutorConversation({
    state,
    activeTab,
    activeMode,
    exchanges,
    onAddExchange,
    onSetActiveMode,
    onClearHistory,
  });

  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const dialogRef = useRef<HTMLElement | null>(null);
  useDialog({dialogRef, isOpen, onClose, initialFocusRef: inputRef});

  useEffect(() => {
    const trimmed = prefilledQuestion?.text.trim();
    if (!trimmed) return;
    setQuestion(trimmed);
    onSetActiveMode('concept_teacher');
  }, [prefilledQuestion?.text, prefilledQuestion?.nonce, onSetActiveMode, setQuestion]);

  const suggestions = getContextualTutorPrompts(
    activeTab,
    activeCountry,
    annualPayments,
    activeMode,
    profile.payCycle,
  );

  const handleReviewOffer = () => {
    onSetActiveMode('bank_offer');
    setQuestion(copy.tutor.offerPromptTemplate);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  return (
    <>
      {/* Calm floating trigger with no bounce or pulsing effects */}
      {!hideTrigger && floatingTutorVisible && activeTab !== 'teacher' && (
        <div className="group fixed bottom-[calc(4.25rem+env(safe-area-inset-bottom))] right-3.5 z-30 md:bottom-5 md:right-5">
          <button
            type="button"
            id="tutor-floating-trigger"
            onClick={onOpen}
            aria-label={lang === 'es' ? 'Abrir tutor FinMentor' : 'Open FinMentor tutor'}
            aria-expanded={isOpen}
            aria-controls="tutor-floating-drawer"
            className="fm-btn-secondary fm-gradient-border inline-flex h-12 w-12 items-center justify-center gap-1.5 rounded-2xl shadow-md transition-transform duration-150 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)] md:h-11 md:w-auto md:px-4"
          >
            <TutorCompassIcon size={21} />
            <span className="hidden text-xs font-semibold tracking-tight whitespace-nowrap md:inline">
              Tutor
            </span>
          </button>
          <button
            type="button"
            onClick={() => onSetFloatingTutorVisible(false)}
            aria-label={copy.floatingTutor.hide}
            title={copy.floatingTutor.hide}
            className="absolute -right-1.5 -top-1.5 hidden h-5 w-5 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)]/90 text-[var(--text-muted)] shadow-sm hover:border-[var(--border-control)] opacity-0 transition-opacity hover:text-[var(--text-primary)] focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-emerald)] group-hover:opacity-100 group-focus-within:opacity-100 md:inline-flex"
          >
            <X className="h-2.5 w-2.5" strokeWidth={2.2} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Accessible overlay scrim (click outside closes cleanly on mobile and desktop) */}
      {createPortal((
        <>
          {isOpen && (
            <div
              aria-hidden="true"
              onClick={onClose}
              className="fixed inset-0 z-40 bg-black/35 backdrop-blur-[1px] transition-opacity duration-200 md:bg-black/10 md:backdrop-blur-none"
            />
          )}

          {/* Slide-over drawer (bottom sheet on mobile, right margin note panel on desktop) */}
          <aside
            ref={dialogRef}
            id="tutor-floating-drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="tutor-drawer-title"
            aria-hidden={!isOpen}
            inert={!isOpen || undefined}
            className={`fixed z-50 flex flex-col overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xl transition-all duration-200 ease-out inset-x-0 bottom-0 h-[85dvh] max-h-[85dvh] overscroll-contain rounded-t-3xl pb-[env(safe-area-inset-bottom)] md:inset-x-auto md:inset-y-3 md:right-3 md:h-auto md:max-h-none md:w-[416px] md:rounded-3xl md:pb-0 ${
              isOpen
                ? 'translate-y-0 opacity-100 md:translate-x-0 md:translate-y-0'
                : 'pointer-events-none translate-y-full opacity-0 md:translate-x-8 md:translate-y-0'
            }`}
          >
            {/* Subtle handle bar on mobile */}
            <div className="flex justify-center pt-2.5 md:hidden" aria-hidden="true">
              <span className="h-1 w-10 rounded-full bg-[var(--border-hairline)]" />
            </div>

            {/* Minimal header */}
            <div className="flex min-w-0 items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 pb-3 pt-2.5 md:rounded-t-3xl md:px-5 md:pt-4">
              <div className="flex min-w-0 items-center gap-2.5">
                <TutorCompassIcon size={24} className="shrink-0" />
                <div className="min-w-0">
                  <h2
                    id="tutor-drawer-title"
                    className="truncate font-display text-base font-bold tracking-tight"
                  >
                    Tutor
                  </h2>
                  {offline && (
                    <p className="truncate text-[11px] text-[var(--text-muted)]">
                      {copy.tutor.offlineStatus}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-0.5">
                <button
                  type="button"
                  onClick={startNewChat}
                  disabled={!hasMessages || loading}
                  aria-label={copy.tutor.newChat}
                  title={copy.tutor.newChat}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)] disabled:opacity-40"
                >
                  <SquarePen className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenWorkspace(question.trim() || undefined)}
                  aria-label={copy.tutor.openWorkspace}
                  title={copy.tutor.openWorkspace}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
                >
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={copy.tutor.close}
                  title={copy.tutor.close}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <TutorChatThread
              exchanges={chronologicalExchanges}
              pendingQuestion={pendingQuestion}
              lang={lang}
              requestError={requestError}
              ariaLabel={lang === 'es' ? 'Conversación con el Tutor' : 'Tutor conversation'}
              className="min-h-0 flex-1 px-4 py-4 sm:px-5"
              emptyState={(
                <TutorEmptyState
                  lang={lang}
                  suggestions={suggestions}
                  suggestionsId="tutor-drawer-suggestions"
                  disabled={loading}
                  onSelect={(text, mode) => void runPrompt(text, mode)}
                />
              )}
            />

            <TutorComposer
              inputId="tutor-drawer-input"
              inputRef={inputRef}
              value={question}
              onChange={setQuestion}
              onSubmit={submitQuestion}
              loading={loading}
              lang={lang}
              placeholder={copy.tutor.composerPlaceholder}
              suggestions={suggestions}
              onSelectSuggestion={(text, mode) => void runPrompt(text, mode)}
              onReviewOffer={handleReviewOffer}
              onOpenGlossary={onOpenGlossary}
              onOpenPrivacy={onOpenPrivacy}
            />
          </aside>
        </>
      ), document.body)}
    </>
  );
};
