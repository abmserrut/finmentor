import React, {useEffect, useRef, useState} from 'react';
import {BookOpen, ShieldCheck, SquarePen, Wrench} from 'lucide-react';
import type {AppState, MentorMode} from '../types/finance';
import {UI_COPY} from '../services/i18nService';
import {getContextualTutorPrompts} from '../services/mentorService';
import {
  getCountryPayrollPreset,
  getEffectiveAnnualPayments,
  getProfileCountryCode,
} from '../services/payrollService';
import type {TutorExchange, TutorSavedNote} from '../services/tutorSessionService';
import type {GuidedPlanAnswers, GuidedPlanGoal} from '../services/guidedPlanService';
import {TutorCompassIcon} from './BrandLogo';
import {GuidedPlanFlow, GuidedPlanStarter} from './GuidedPlanFlow';
import {TutorToolsPanel} from './TutorToolsPanel';
import {TutorChatThread, TutorEmptyState} from './TutorChatThread';
import {TutorComposer} from './TutorComposer';
import {useTutorConversation} from '../hooks/useTutorConversation';
import type {TutorNotesErrorCode} from '../services/tutorNotesVaultService';

interface TeacherViewProps {
  state: AppState;
  exchanges: TutorExchange[];
  activeMode: MentorMode;
  prefilledQuestion?: {text: string; nonce: number} | null;
  notes: TutorSavedNote[];
  notesError?: TutorNotesErrorCode | null;
  onClearNotesError?: () => void;
  onSetActiveMode: (mode: MentorMode) => void;
  onAddExchange: (exchange: TutorExchange) => void;
  onClearHistory: () => void;
  onSaveNote: (note: TutorSavedNote) => void;
  onDeleteNote: (id: string) => void;
  onCreateSavingsGoal: (title: string, targetAmount: number) => void;
  onApplyGuidedPlan: (answers: GuidedPlanAnswers) => void;
  onNavigateOverview: () => void;
  onNavigatePrivacy: () => void;
  onNavigateLearn: () => void;
  onNavigateSimulator: () => void;
  showFloatingTutor: boolean;
  onSetFloatingTutorVisible: (visible: boolean) => void;
}

export const TeacherView: React.FC<TeacherViewProps> = ({
  state,
  exchanges,
  activeMode,
  prefilledQuestion,
  notes,
  notesError,
  onClearNotesError,
  onSetActiveMode,
  onAddExchange,
  onClearHistory,
  onSaveNote,
  onDeleteNote,
  onCreateSavingsGoal,
  onApplyGuidedPlan,
  onNavigateOverview,
  onNavigatePrivacy,
  onNavigateLearn,
  onNavigateSimulator,
  showFloatingTutor,
  onSetFloatingTutorVisible,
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
  const [toolsOpen, setToolsOpen] = useState(false);
  const [guidedPlanOpen, setGuidedPlanOpen] = useState(false);
  const [guidedGoal, setGuidedGoal] = useState<GuidedPlanGoal | null>(null);
  const questionInputRef = useRef<HTMLTextAreaElement | null>(null);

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
    activeTab: 'teacher',
    activeMode,
    exchanges,
    onAddExchange,
    onSetActiveMode,
    onClearHistory,
  });

  const contextPrompts = getContextualTutorPrompts(
    'teacher',
    activeCountry,
    annualPayments,
    activeMode,
    profile.payCycle,
  );

  useEffect(() => {
    const trimmed = prefilledQuestion?.text.trim();
    if (trimmed) setQuestion(trimmed);
  }, [prefilledQuestion?.text, prefilledQuestion?.nonce, setQuestion]);

  const closeGuidedPlan = () => {
    setGuidedPlanOpen(false);
    setGuidedGoal(null);
  };

  const openGuidedPlan = (goal: GuidedPlanGoal | null) => {
    setGuidedGoal(goal);
    setGuidedPlanOpen(true);
  };

  const focusComposer = () => {
    requestAnimationFrame(() => questionInputRef.current?.focus());
  };

  const handleRunPrompt = (text: string, mode?: MentorMode) => {
    if (guidedPlanOpen) closeGuidedPlan();
    void runPrompt(text, mode);
  };

  const handleSubmitQuestion = () => {
    if (guidedPlanOpen) closeGuidedPlan();
    submitQuestion();
  };

  const handleSwitchToFreeForm = () => {
    closeGuidedPlan();
    focusComposer();
  };

  const saveExchange = (exchange: TutorExchange, kind: 'note' | 'plan') => {
    const title = kind === 'plan'
      ? lang === 'es' ? `Plan: ${exchange.question}` : `Plan: ${exchange.question}`
      : lang === 'es' ? `Nota: ${exchange.question}` : `Note: ${exchange.question}`;
    const body = kind === 'plan'
      ? [exchange.response.answer, ...exchange.response.keyTakeaways].join('\n')
      : exchange.response.answer;
    onSaveNote(makeNote(title, body, kind));
    setToolsOpen(true);
  };

  const handleReferenceAttachment = (prompt: string) => {
    setQuestion(prompt);
    setToolsOpen(false);
    focusComposer();
  };

  const handleReviewOffer = () => {
    onSetActiveMode('bank_offer');
    setQuestion(copy.tutor.offerPromptTemplate);
    setToolsOpen(false);
    focusComposer();
  };

  const workspaceGreeting = lang === 'es'
    ? '¿Qué te gustaría conseguir primero con tu dinero?'
    : 'What would you like to sort out first with your money?';

  return (
    <div className="min-w-0 space-y-4">
      <header className="flex min-w-0 flex-col gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-4">
        <div className="flex min-w-0 items-center gap-3">
          <TutorCompassIcon size={26} className="shrink-0 text-[var(--accent-emerald)]" />
          <div className="min-w-0">
            {offline && (
              <p className="text-[11px] font-medium text-[var(--text-muted)]">
                {copy.tutor.offlineStatus}
              </p>
            )}
            <h1 className="font-display text-xl font-bold leading-tight">
              {lang === 'es' ? 'Espacio Tutor' : 'Tutor workspace'}
            </h1>
          </div>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => {
              closeGuidedPlan();
              startNewChat();
            }}
            disabled={!hasMessages || loading}
            aria-label={copy.tutor.newChat}
            title={copy.tutor.newChat}
            className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-canvas)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)] disabled:opacity-40"
          >
            <SquarePen className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onNavigateLearn}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2 text-[11px] font-semibold text-[var(--accent-emerald)] underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            {lang === 'es' ? 'Aprende y glosario' : 'Learn and glossary'}
          </button>
          <button
            type="button"
            aria-expanded={toolsOpen}
            aria-controls="tutor-tools-panel"
            onClick={() => setToolsOpen((open) => !open)}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)] ${
              toolsOpen
                ? 'border-[var(--accent-emerald)] bg-[var(--accent-emerald-soft)] text-[var(--accent-positive)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
            {lang === 'es' ? 'Herramientas' : 'Tools'}
          </button>
          <button
            type="button"
            onClick={onNavigatePrivacy}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-[11px] font-semibold text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
          >
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            {copy.tutor.privacy}
          </button>
        </div>
      </header>

      <div
        className={`grid min-w-0 gap-4 ${
          toolsOpen ? 'lg:grid-cols-[minmax(0,1fr)_340px]' : ''
        }`}
      >
        <div className={`min-w-0 ${toolsOpen ? 'hidden lg:block' : 'block'}`}>
          <div className="min-w-0 overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
            <TutorChatThread
              exchanges={chronologicalExchanges}
              pendingQuestion={pendingQuestion}
              lang={lang}
              requestError={requestError}
              ariaLabel={lang === 'es' ? 'Conversación con el Tutor' : 'Tutor conversation'}
              className="min-h-[260px] max-h-[min(62dvh,640px)] px-4 py-4 sm:px-5"
              emptyState={(
                <TutorEmptyState
                  lang={lang}
                  greeting={workspaceGreeting}
                  suggestions={guidedPlanOpen ? [] : contextPrompts}
                  suggestionsId="tutor-workspace-suggestions"
                  suggestionsLabel={
                    lang === 'es' ? 'O prueba una pregunta rápida' : 'Or ask a quick question'
                  }
                  disabled={loading}
                  onSelect={(text, mode) => handleRunPrompt(text, mode)}
                >
                  {guidedPlanOpen ? (
                    <GuidedPlanFlow
                      state={state}
                      initialGoal={guidedGoal}
                      onSave={onApplyGuidedPlan}
                      onCancel={closeGuidedPlan}
                      onSwitchToFreeForm={handleSwitchToFreeForm}
                      onOpenOverview={() => {
                        closeGuidedPlan();
                        onNavigateOverview();
                      }}
                    />
                  ) : (
                    <GuidedPlanStarter
                      lang={lang}
                      onSelectGoal={(goal) => openGuidedPlan(goal)}
                      onStartStepByStep={() => openGuidedPlan(null)}
                    />
                  )}
                </TutorEmptyState>
              )}
              renderExchangeFooter={(exchange) => (
                <>
                  <button
                    type="button"
                    onClick={() => saveExchange(exchange, 'note')}
                    className="inline-flex min-h-[34px] min-w-0 flex-1 items-center justify-center rounded-lg px-2 text-[11px] font-semibold text-[var(--accent-emerald)] hover:bg-[var(--accent-emerald-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
                  >
                    {lang === 'es' ? 'Guardar nota' : 'Save note'}
                  </button>
                  <button
                    type="button"
                    onClick={() => saveExchange(exchange, 'plan')}
                    className="inline-flex min-h-[34px] min-w-0 flex-1 items-center justify-center rounded-lg px-2 text-[11px] font-semibold text-[var(--accent-emerald)] hover:bg-[var(--accent-emerald-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
                  >
                    {lang === 'es' ? 'Guardar plan' : 'Save plan'}
                  </button>
                </>
              )}
            />
            <TutorComposer
              inputId="tutor-workspace-question"
              inputRef={questionInputRef}
              value={question}
              onChange={setQuestion}
              onSubmit={handleSubmitQuestion}
              loading={loading}
              lang={lang}
              placeholder={copy.tutor.composerPlaceholder}
              suggestions={contextPrompts}
              onSelectSuggestion={(text, mode) => handleRunPrompt(text, mode)}
              onReviewOffer={handleReviewOffer}
            />
          </div>
        </div>

        {toolsOpen && (
          <div
            id="tutor-tools-panel"
            role="region"
            aria-label={lang === 'es' ? 'Herramientas del Tutor' : 'Tutor tools'}
            className="min-w-0"
          >
            <TutorToolsPanel
              state={state}
              notes={notes}
              notesError={notesError}
              onClearNotesError={onClearNotesError}
              onAskTutor={(prompt, mode) => handleRunPrompt(prompt, mode)}
              onSaveNote={onSaveNote}
              onDeleteNote={onDeleteNote}
              onNavigateSimulator={onNavigateSimulator}
              onCreateSavingsGoal={onCreateSavingsGoal}
              onReferenceAttachment={handleReferenceAttachment}
            />
            <div className="mt-3 flex min-w-0 items-center justify-between gap-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-[var(--text-primary)]">
                  {copy.floatingTutor.show}
                </p>
                <p className="text-[10px] text-[var(--text-muted)]">
                  {copy.floatingTutor.availableOutsideTutor}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={showFloatingTutor}
                aria-label={copy.floatingTutor.show}
                onClick={() => onSetFloatingTutorVisible(!showFloatingTutor)}
                className={`inline-flex min-h-[36px] min-w-[68px] shrink-0 items-center justify-center rounded-full border px-3 text-[11px] font-semibold ${
                  showFloatingTutor
                    ? 'border-[var(--accent-emerald)] bg-[var(--accent-emerald-soft)] text-[var(--accent-positive)]'
                    : 'border-[var(--border-control)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                }`}
              >
                {showFloatingTutor
                  ? copy.floatingTutor.enabled
                  : copy.floatingTutor.disabled}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

function makeNote(title: string, body: string, kind: 'note' | 'plan'): TutorSavedNote {
  return {
    id: typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `note_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    title: title.slice(0, 120),
    body: body.slice(0, 6_000),
    kind,
    createdAtIso: new Date().toISOString(),
  };
}
