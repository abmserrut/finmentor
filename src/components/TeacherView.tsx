import React, {useRef, useState} from 'react';
import {ChevronDown, Trash2} from 'lucide-react';
import type {AppState, MentorMode, MentorResponse, WorkspaceTab} from '../types/finance';
import {buildAnonymizedSummary, getDefaultBudgetPeriod} from '../services/financeService';
import {UI_COPY} from '../services/i18nService';
import {
  TUTOR_MODE_TABS,
  WORKSPACE_TAB_CONTEXT_LABELS,
  askFinMentor,
  getContextualTutorPrompts,
} from '../services/mentorService';
import {getCountryPayrollPreset, getEffectiveAnnualPayments, getProfileCountryCode} from '../services/payrollService';
import type {TutorExchange, TutorSavedNote} from '../services/tutorSessionService';
import {TutorCompassIcon} from './BrandLogo';
import {TutorToolsPanel} from './TutorToolsPanel';
import {InlineNotice} from './ui/InlineNotice';
import {TutorAnswerCard} from './ui/TutorAnswerCard';
import {useCollapsibleSuggestions} from '../hooks/useCollapsibleSuggestions';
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
  onNavigatePrivacy: () => void;
  onNavigateLearn: () => void;
  onNavigateSimulator: () => void;
  showFloatingTutor: boolean;
  onSetFloatingTutorVisible: (visible: boolean) => void;
}

type MobileTutorPanel = 'conversation' | 'tools';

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
  onNavigatePrivacy,
  onNavigateLearn,
  onNavigateSimulator,
  showFloatingTutor,
  onSetFloatingTutorVisible,
}) => {
  const {profile, transactions, debts, subscriptions} = state;
  const lang = profile.language;
  const activeCountry = getProfileCountryCode(profile);
  const countryPreset = getCountryPayrollPreset(activeCountry);
  const annualPayments = profile.payroll
    ? getEffectiveAnnualPayments(profile.payroll)
    : countryPreset.defaultAnnualPayments;
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [requestError, setRequestError] = useState('');
  const [mobilePanel, setMobilePanel] = useState<MobileTutorPanel>('conversation');
  const questionInputRef = useRef<HTMLInputElement | null>(null);
  const shouldFocusQuestionRef = useRef(false);
  const contextPrompts = getContextualTutorPrompts('teacher', activeCountry, annualPayments, activeMode, profile.payCycle);
  const copy = UI_COPY[lang];
  const hasConversation = exchanges.length > 0;
  const {
    suggestionsOpen,
    showSuggestionsToggle,
    toggleSuggestions,
    collapseSuggestions,
  } = useCollapsibleSuggestions({hasConversation});

  React.useEffect(() => {
    const trimmed = prefilledQuestion?.text.trim();
    if (trimmed) setQuestion(trimmed);
  }, [prefilledQuestion?.text, prefilledQuestion?.nonce]);

  React.useEffect(() => {
    if (mobilePanel === 'conversation' && shouldFocusQuestionRef.current) {
      shouldFocusQuestionRef.current = false;
      questionInputRef.current?.focus();
    }
  }, [mobilePanel]);

  const runPrompt = async (prompt: string, mode: MentorMode = activeMode) => {
    const trimmed = prompt.trim();
    if (!trimmed || loading) return;
    collapseSuggestions();
    setLoading(true);
    setRequestError('');
    setQuestion('');
    onSetActiveMode(mode);
    try {
      const activePeriod = getDefaultBudgetPeriod(transactions);
      const anonymizedSummary = buildAnonymizedSummary(profile, transactions, debts, subscriptions, activePeriod);
      const response = await askFinMentor(
        {
          mode,
          region: profile.region,
          profileMode: profile.mode,
          question: trimmed,
          anonymizedSummary,
        },
        profile.privacySettings.aiEnabled,
        lang,
        profile.privacySettings.localOnly,
      );
      onAddExchange(makeExchange(trimmed, mode, response, 'teacher'));
    } catch {
      setRequestError(
        lang === 'es'
          ? 'No pudimos completar la respuesta. Inténtalo de nuevo.'
          : 'We could not finish the answer. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void runPrompt(question);
  };

  const saveExchange = (exchange: TutorExchange, kind: 'note' | 'plan') => {
    const title = kind === 'plan'
      ? lang === 'es' ? `Plan: ${exchange.question}` : `Plan: ${exchange.question}`
      : lang === 'es' ? `Nota: ${exchange.question}` : `Note: ${exchange.question}`;
    const body = kind === 'plan'
      ? [exchange.response.answer, ...exchange.response.keyTakeaways].join('\n')
      : exchange.response.answer;
    onSaveNote(makeNote(title, body, kind));
    setMobilePanel('tools');
  };

  const conversationVisible = mobilePanel === 'conversation';
  const handleReferenceAttachment = (prompt: string) => {
    setQuestion(prompt);
    if (conversationVisible) {
      questionInputRef.current?.focus();
      return;
    }
    shouldFocusQuestionRef.current = true;
    setMobilePanel('conversation');
  };

  return (
    <div className="min-w-0 space-y-4">
      <header className="flex min-w-0 flex-col gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5">
        <div className="flex min-w-0 items-start gap-3">
          <TutorCompassIcon size={26} className="mt-0.5 shrink-0 text-[var(--accent-emerald)]" />
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-[var(--accent-emerald)]">
              {!profile.privacySettings.localOnly && profile.privacySettings.aiEnabled
                ? lang === 'es' ? 'Tutor en línea con resumen agregado' : 'Online Tutor with an aggregated summary'
                : lang === 'es' ? 'Guía disponible sin conexión' : 'Guide available offline'}
            </p>
            <h1 className="mt-1 font-display text-xl font-bold">
              {lang === 'es' ? 'Espacio Tutor' : 'Tutor workspace'}
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
              {lang === 'es'
                ? 'Haz preguntas y conserva tus respuestas, notas y próximos pasos en un solo lugar.'
                : 'Ask questions and keep your answers, notes, and next steps together.'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          <button type="button" onClick={onNavigateLearn} className="min-h-[36px] rounded-lg px-2.5 text-left text-[11px] font-semibold text-[var(--accent-emerald)] underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]">
            {lang === 'es' ? 'Ir a Aprende y glosario' : 'Go to Learn and glossary'}
          </button>
          <button type="button" onClick={onNavigatePrivacy} className="min-h-[36px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
            {lang === 'es' ? 'Privacidad' : 'Privacy'}
          </button>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-1 rounded-xl bg-[var(--bg-subtle)] p-1 lg:hidden" role="tablist" aria-label={lang === 'es' ? 'Secciones del Tutor' : 'Tutor sections'}>
        {([
          {id: 'conversation', label: lang === 'es' ? 'Conversación' : 'Conversation'},
          {id: 'tools', label: lang === 'es' ? 'Herramientas' : 'Tools'},
        ] as const).map((tab) => (
          <button key={tab.id} type="button" role="tab" aria-selected={mobilePanel === tab.id} onClick={() => setMobilePanel(tab.id)} className={`min-h-[38px] rounded-lg px-2 text-xs font-semibold ${mobilePanel === tab.id ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm' : 'text-[var(--text-secondary)]'}`}>
            {tab.label}
          </button>
        ))}
      </div>

      <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className={`min-w-0 space-y-4 ${conversationVisible ? 'block' : 'hidden'} lg:block`} aria-label={lang === 'es' ? 'Conversación con el Tutor' : 'Tutor conversation'}>
          <div className="min-w-0 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-[var(--text-muted)]">{WORKSPACE_TAB_CONTEXT_LABELS.teacher[lang]}</p>
                <h2 className="mt-1 font-display text-base font-semibold">
                  {lang === 'es' ? '¿Qué quieres resolver hoy?' : 'What would you like to work through today?'}
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {exchanges.length > 0 && (
                  <button type="button" onClick={onClearHistory} className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-2 text-[11px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-canvas)] hover:text-[var(--text-primary)]">
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {lang === 'es' ? 'Limpiar historial' : 'Clear history'}
                  </button>
                )}
              </div>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-xl bg-[var(--bg-subtle)] p-1" role="tablist" aria-label={lang === 'es' ? 'Modo de ayuda del Tutor' : 'Tutor help mode'}>
              {TUTOR_MODE_TABS.map((tab) => (
                <button key={tab.id} type="button" role="tab" aria-selected={activeMode === tab.id} onClick={() => onSetActiveMode(tab.id)} className={`min-h-[40px] min-w-0 rounded-lg px-1.5 py-1 text-center text-[10px] font-semibold leading-tight sm:text-[11px] ${activeMode === tab.id ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}>
                  {tab[lang]}
                </button>
              ))}
            </div>

            <div className="mt-3 space-y-2">
              {showSuggestionsToggle && (
                <button
                  type="button"
                  onClick={toggleSuggestions}
                  aria-expanded={suggestionsOpen}
                  aria-controls="tutor-workspace-suggestions"
                  className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg px-1 text-[11px] font-semibold text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
                >
                  <span>{copy.tutor.suggestions}</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${
                      suggestionsOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
              )}
              {suggestionsOpen && (
                <div id="tutor-workspace-suggestions" className="flex min-w-0 flex-wrap gap-2">
                  {contextPrompts.map((prompt) => (
                    <button key={prompt.id} type="button" disabled={loading} onClick={() => void runPrompt(prompt[lang], prompt.mode)} className="min-h-[36px] max-w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-left text-[11px] font-medium text-[var(--text-secondary)] hover:border-[var(--accent-emerald)] hover:text-[var(--text-primary)] disabled:opacity-50">
                      {prompt[lang]}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <form onSubmit={handleSubmit} className="mt-4 flex min-w-0 flex-col gap-2 sm:flex-row">
              <label htmlFor="tutor-workspace-question" className="sr-only">
                {lang === 'es' ? 'Escribe tu pregunta para el Tutor' : 'Write your question for the Tutor'}
              </label>
              <input ref={questionInputRef} id="tutor-workspace-question" type="text" value={question} onChange={(event) => setQuestion(event.target.value)} placeholder={lang === 'es' ? 'Escribe tu pregunta...' : 'Write your question...'} className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm focus-visible:outline-2 focus-visible:outline-[var(--accent-emerald)]" />
              <button type="submit" disabled={loading || !question.trim()} className="fm-btn-gradient inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl px-5 py-2 text-xs font-semibold disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]">
                {loading ? lang === 'es' ? 'Pensando...' : 'Thinking...' : lang === 'es' ? 'Preguntar' : 'Ask'}
              </button>
            </form>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3">
              <div>
                <p className="text-[11px] font-medium text-[var(--text-primary)]">{UI_COPY[lang].floatingTutor.show}</p>
                <p className="text-[10px] text-[var(--text-muted)]">{UI_COPY[lang].floatingTutor.availableOutsideTutor}</p>
              </div>
              <button type="button" role="switch" aria-checked={showFloatingTutor} aria-label={UI_COPY[lang].floatingTutor.show} onClick={() => onSetFloatingTutorVisible(!showFloatingTutor)} className={`inline-flex min-h-[36px] min-w-[68px] items-center justify-center rounded-full border px-3 text-[11px] font-semibold ${showFloatingTutor ? 'border-[var(--accent-emerald)] bg-[var(--accent-emerald-soft)] text-[var(--accent-positive)]' : 'border-[var(--border-control)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'}`}>
                {showFloatingTutor ? UI_COPY[lang].floatingTutor.enabled : UI_COPY[lang].floatingTutor.disabled}
              </button>
            </div>
          </div>

          {requestError && (
            <InlineNotice tone="error" role="alert">
              {requestError}
            </InlineNotice>
          )}

          <div className="space-y-3">
            {exchanges.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 text-center text-xs text-[var(--text-muted)]">
                {lang === 'es' ? 'Tus preguntas y respuestas aparecerán aquí.' : 'Your questions and answers will appear here.'}
              </p>
            ) : (
              [...exchanges].reverse().map((exchange) => (
                <ConversationExchange key={exchange.id} exchange={exchange} lang={lang} onSave={saveExchange} />
              ))
            )}
          </div>
        </section>

        <div className={`min-w-0 ${mobilePanel === 'tools' ? 'block' : 'hidden'} lg:block`}>
          <TutorToolsPanel
            state={state}
            notes={notes}
            notesError={notesError}
            onClearNotesError={onClearNotesError}
            onAskTutor={(prompt, mode) => void runPrompt(prompt, mode)}
            onSaveNote={onSaveNote}
            onDeleteNote={onDeleteNote}
            onNavigateSimulator={onNavigateSimulator}
            onCreateSavingsGoal={onCreateSavingsGoal}
            onReferenceAttachment={handleReferenceAttachment}
          />
        </div>
      </div>
    </div>
  );
};

interface ConversationExchangeProps {
  exchange: TutorExchange;
  lang: 'es' | 'en';
  onSave: (exchange: TutorExchange, kind: 'note' | 'plan') => void;
}

const ConversationExchange: React.FC<ConversationExchangeProps> = ({exchange, lang, onSave}) => (
  <article className="min-w-0 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5">
    <p className="break-words text-xs font-semibold text-[var(--text-primary)]">{exchange.question}</p>
    <div className="mt-2">
      <TutorAnswerCard
        response={exchange.response}
        lang={lang}
        footer={
          <>
            <button
              type="button"
              onClick={() => onSave(exchange, 'note')}
              className="inline-flex min-h-[34px] min-w-0 flex-1 items-center justify-center rounded-lg px-2 text-[11px] font-semibold text-[var(--accent-emerald)] hover:bg-[var(--accent-emerald-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
            >
              {lang === 'es' ? 'Guardar nota' : 'Save note'}
            </button>
            <button
              type="button"
              onClick={() => onSave(exchange, 'plan')}
              className="inline-flex min-h-[34px] min-w-0 flex-1 items-center justify-center rounded-lg px-2 text-[11px] font-semibold text-[var(--accent-emerald)] hover:bg-[var(--accent-emerald-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
            >
              {lang === 'es' ? 'Guardar plan' : 'Save plan'}
            </button>
          </>
        }
      />
    </div>
  </article>
);

function makeExchange(
  question: string,
  mode: MentorMode,
  response: MentorResponse,
  contextTab: WorkspaceTab,
): TutorExchange {
  return {
    id: typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `exchange_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    mode,
    question,
    response,
    createdAtIso: new Date().toISOString(),
    contextTab,
  };
}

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
