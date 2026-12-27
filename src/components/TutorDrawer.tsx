import React, {useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {ArrowUpRight, BookOpen, ChevronDown, Eye, EyeOff, Send, X} from 'lucide-react';
import type {AppState, MentorMode, WorkspaceTab} from '../types/finance';
import {UI_COPY} from '../services/i18nService';
import {buildAnonymizedSummary, getDefaultBudgetPeriod} from '../services/financeService';
import {
  TUTOR_MODE_TABS,
  WORKSPACE_TAB_CONTEXT_LABELS,
  askFinMentor,
  getContextualTutorPrompts,
} from '../services/mentorService';
import {
  getCountryPayrollPreset,
  getEffectiveAnnualPayments,
  getProfileCountryCode,
} from '../services/payrollService';
import {TutorCompassIcon} from './BrandLogo';
import {InlineNotice} from './ui/InlineNotice';
import {TutorAnswerCard} from './ui/TutorAnswerCard';
import {useDialog} from '../hooks/useDialog';
import {useCollapsibleSuggestions} from '../hooks/useCollapsibleSuggestions';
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
  floatingTutorVisible,
  onOpen,
  onClose,
  onSetFloatingTutorVisible,
  onOpenGlossary,
  onOpenWorkspace,
  onOpenPrivacy,
}) => {
  const {profile, transactions, debts, subscriptions} = state;
  const lang = profile.language;
  const copy = UI_COPY[lang];
  const activeCountry = getProfileCountryCode(profile);
  const countryPreset = getCountryPayrollPreset(activeCountry);
  const annualPayments = profile.payroll
    ? getEffectiveAnnualPayments(profile.payroll)
    : countryPreset.defaultAnnualPayments;

  const mode = activeMode;
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [requestError, setRequestError] = useState('');
  const [offerAmount, setOfferAmount] = useState('');
  const [offerMonths, setOfferMonths] = useState('');
  const [offerApr, setOfferApr] = useState('');
  const [offerInstallment, setOfferInstallment] = useState('');
  const [offerError, setOfferError] = useState('');

  const inputRef = useRef<HTMLInputElement | null>(null);
  const dialogRef = useRef<HTMLElement | null>(null);
  useDialog({dialogRef, isOpen, onClose, initialFocusRef: inputRef});

  useEffect(() => {
    const trimmed = prefilledQuestion?.text.trim();
    if (!trimmed) return;
    setQuestion(trimmed);
    onSetActiveMode('concept_teacher');
  }, [prefilledQuestion?.text, prefilledQuestion?.nonce, onSetActiveMode]);

  const latestExchange = exchanges[0] ?? null;
  const response = latestExchange?.response ?? null;
  const lastAsked = latestExchange?.question ?? '';
  const hasConversation = exchanges.length > 0;
  const {
    suggestionsOpen,
    showSuggestionsToggle,
    toggleSuggestions,
    collapseSuggestions,
  } = useCollapsibleSuggestions({hasConversation});

  const suggestions = getContextualTutorPrompts(activeTab, activeCountry, annualPayments, mode, profile.payCycle);
  const contextLabel = WORKSPACE_TAB_CONTEXT_LABELS[activeTab][lang];
  const modeCopy = {
    concept_teacher: {
      caption: lang === 'es' ? 'Conceptos de esta pantalla' : 'Concepts for this screen',
      placeholder:
        lang === 'es'
          ? '¿Qué concepto quieres entender?'
          : 'Which concept would you like explained?',
      helper:
        lang === 'es'
          ? 'Elige una sugerencia o pide una explicación sencilla.'
          : 'Choose a suggestion or ask for a plain-language explanation.',
    },
    bank_offer: {
      caption: lang === 'es' ? 'Revisa costos y ofertas' : 'Review costs and offers',
      placeholder:
        lang === 'es'
          ? 'Describe una oferta, préstamo o cuota...'
          : 'Describe an offer, loan, or payment...',
      helper:
        lang === 'es'
          ? 'Compara el costo total, las cuotas y las señales de alerta antes de aceptar.'
          : 'Compare total cost, payments, and warning signs before accepting.',
    },
    habit_coach: {
      caption: lang === 'es' ? 'Tu siguiente paso' : 'Your next step',
      placeholder:
        lang === 'es'
          ? '¿Qué pequeño paso financiero puedo dar?'
          : 'What small financial step can I take?',
      helper:
        lang === 'es'
          ? 'Busca una acción pequeña y realista para avanzar esta semana.'
          : 'Find one small, realistic action to make progress this week.',
    },
  }[mode];

  const handleOfferReview = (event: React.FormEvent) => {
    event.preventDefault();
    const amount = Number(offerAmount);
    const months = Number(offerMonths);
    const apr = offerApr ? Number(offerApr) : null;
    const installment = offerInstallment ? Number(offerInstallment) : null;

    if (
      !Number.isFinite(amount) ||
      amount <= 0 ||
      !Number.isInteger(months) ||
      months <= 0 ||
      (apr === null && installment === null) ||
      (apr !== null && (!Number.isFinite(apr) || apr <= 0)) ||
      (installment !== null && (!Number.isFinite(installment) || installment <= 0))
    ) {
      setOfferError(
        lang === 'es'
          ? 'Indica un monto, un plazo y una tasa anual o una cuota mensual válidos.'
          : 'Enter a valid amount, term, and either an annual rate or monthly payment.',
      );
      return;
    }

    setOfferError('');
    const offerDetails = [
      `${lang === 'es' ? 'monto' : 'amount'} ${profile.currency} ${amount}`,
      `${lang === 'es' ? 'plazo' : 'term'} ${months} ${lang === 'es' ? 'meses' : 'months'}`,
      apr !== null
        ? `${lang === 'es' ? 'tasa anual' : 'annual rate'} ${apr}%`
        : '',
      installment !== null
        ? `${lang === 'es' ? 'cuota mensual' : 'monthly payment'} ${profile.currency} ${installment}`
        : '',
    ]
      .filter(Boolean)
      .join(', ');
    const prompt =
      lang === 'es'
        ? `Revisa esta oferta bancaria antes de firmar: ${offerDetails}. Calcula el costo total aproximado, señala los riesgos y dime qué debo confirmar.`
        : `Review this bank offer before I sign: ${offerDetails}. Estimate the total cost, flag the risks, and tell me what to confirm.`;
    void runPrompt(prompt, 'bank_offer');
  };

  const runPrompt = async (promptText: string, chosenMode: MentorMode) => {
    const trimmed = promptText.trim();
    if (!trimmed) return;
    collapseSuggestions();
    setLoading(true);
    setRequestError('');
    setQuestion('');
    onSetActiveMode(chosenMode);
    try {
      const activePeriod = getDefaultBudgetPeriod(transactions);
      const anonymizedSummary = buildAnonymizedSummary(profile, transactions, debts, subscriptions, activePeriod);
      const result = await askFinMentor(
        {
          mode: chosenMode,
          region: profile.region,
          profileMode: profile.mode,
          question: trimmed,
          anonymizedSummary,
        },
        profile.privacySettings.aiEnabled,
        lang,
        profile.privacySettings.localOnly,
      );
      onAddExchange({
        id: typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `exchange_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        mode: chosenMode,
        question: trimmed,
        response: result,
        createdAtIso: new Date().toISOString(),
        contextTab: activeTab,
      });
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

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    void runPrompt(question, mode);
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

      {/* Accessible overlay scrim (click outside closes cleanly on mobile & desktop) */}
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
        className={`fixed z-50 flex flex-col border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xl transition-all duration-200 ease-out inset-x-0 bottom-0 max-h-[85dvh] overscroll-contain rounded-t-3xl pb-[env(safe-area-inset-bottom)] md:inset-x-auto md:inset-y-3 md:right-3 md:max-h-none md:w-[416px] md:rounded-3xl md:pb-0 ${
          isOpen
            ? 'translate-y-0 opacity-100 md:translate-x-0 md:translate-y-0'
            : 'pointer-events-none translate-y-full opacity-0 md:translate-x-8 md:translate-y-0'
        }`}
      >
        {/* Subtle handle bar on mobile */}
        <div className="flex justify-center pt-2.5 md:hidden" aria-hidden="true">
          <span className="h-1 w-10 rounded-full bg-[var(--border-hairline)]" />
        </div>

        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 pb-3.5 pt-3 md:rounded-t-3xl md:pt-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <TutorCompassIcon size={24} />
            <div className="min-w-0">
              <h2
                id="tutor-drawer-title"
                className="truncate font-display text-base font-bold tracking-tight"
              >
                {lang === 'es' ? 'Tutor FinMentor' : 'FinMentor Tutor'}
              </h2>
              <p className="truncate text-xs text-[var(--text-muted)]">
                {contextLabel}
                {activeTab === 'overview' ? ` · ${countryPreset.shortLabel[lang]}` : ''}
                {' · '}
                {!profile.privacySettings.localOnly && profile.privacySettings.aiEnabled
                  ? lang === 'es'
                    ? 'En línea · resumen agregado'
                    : 'Online · aggregated summary'
                  : lang === 'es'
                    ? 'Sin conexión'
                    : 'Offline guide'}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              onClick={() => onSetFloatingTutorVisible(!floatingTutorVisible)}
              aria-pressed={floatingTutorVisible}
              aria-label={floatingTutorVisible ? copy.floatingTutor.hide : copy.floatingTutor.show}
              title={floatingTutorVisible ? copy.floatingTutor.hide : copy.floatingTutor.show}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
            >
              {floatingTutorVisible ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={lang === 'es' ? 'Cerrar panel del tutor' : 'Close tutor panel'}
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4">
          {/* Short mode tabs */}
          <div
            role="tablist"
            aria-label={lang === 'es' ? 'Tipo de ayuda del tutor' : 'Tutor help mode'}
            className="grid grid-cols-3 gap-1 rounded-2xl bg-[var(--bg-subtle)] p-1"
          >
            {TUTOR_MODE_TABS.map((tab) => {
              const selected = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => onSetActiveMode(tab.id)}
                  className={`min-h-[40px] rounded-xl px-2 py-1.5 text-center text-[11px] font-semibold leading-tight transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-emerald)] ${
                    selected
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {tab[lang]}
                </button>
              );
            })}
          </div>

          {mode === 'bank_offer' && (
            <details className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
              <summary className="cursor-pointer text-xs font-semibold text-[var(--text-primary)]">
                {lang === 'es' ? 'Revisar una oferta en un toque' : 'Check an offer in one step'}
              </summary>
              <form onSubmit={handleOfferReview} className="mt-3 space-y-2.5">
                <div className="grid min-w-0 grid-cols-2 gap-2">
                  <label className="min-w-0 text-[11px] text-[var(--text-secondary)]">
                    {lang === 'es' ? `Monto (${profile.currency})` : `Amount (${profile.currency})`}
                    <input
                      type="number"
                      min="0.01"
                      step="any"
                      value={offerAmount}
                      onChange={(event) => setOfferAmount(event.target.value)}
                      className="mt-1 min-h-[38px] w-full min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 text-xs"
                    />
                  </label>
                  <label className="min-w-0 text-[11px] text-[var(--text-secondary)]">
                    {lang === 'es' ? 'Plazo (meses)' : 'Term (months)'}
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={offerMonths}
                      onChange={(event) => setOfferMonths(event.target.value)}
                      className="mt-1 min-h-[38px] w-full min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 text-xs"
                    />
                  </label>
                  <label className="min-w-0 text-[11px] text-[var(--text-secondary)]">
                    {lang === 'es' ? 'Tasa anual (%)' : 'Annual rate (%)'}
                    <input
                      type="number"
                      min="0.01"
                      step="any"
                      value={offerApr}
                      onChange={(event) => setOfferApr(event.target.value)}
                      className="mt-1 min-h-[38px] w-full min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 text-xs"
                    />
                  </label>
                  <label className="min-w-0 text-[11px] text-[var(--text-secondary)]">
                    {lang === 'es' ? `Cuota mensual (${profile.currency})` : `Monthly payment (${profile.currency})`}
                    <input
                      type="number"
                      min="0.01"
                      step="any"
                      value={offerInstallment}
                      onChange={(event) => setOfferInstallment(event.target.value)}
                      className="mt-1 min-h-[38px] w-full min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 text-xs"
                    />
                  </label>
                </div>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {lang === 'es'
                    ? 'Completa la tasa anual o la cuota mensual.'
                    : 'Enter either the annual rate or monthly payment.'}
                </p>
                {offerError && (
                  <p role="alert" className="text-[11px] text-[var(--accent-terracotta)]">
                    {offerError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={loading}
                  className="fm-btn-secondary min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
                >
                  {lang === 'es' ? 'Analizar oferta' : 'Review offer'}
                </button>
              </form>
            </details>
          )}


          {/* Contextual starter prompts: open on empty chat, collapsed after first send */}
          <div className="space-y-2">
            {showSuggestionsToggle && (
              <button
                type="button"
                onClick={toggleSuggestions}
                aria-expanded={suggestionsOpen}
                aria-controls="tutor-drawer-suggestions"
                className="flex min-h-[36px] w-full items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-left text-[11px] font-semibold text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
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
              <div id="tutor-drawer-suggestions" className="space-y-2">
                <p className="text-xs font-medium text-[var(--text-muted)]">
                  {modeCopy.caption}
                </p>
                <div className="flex flex-col gap-2">
                  {suggestions.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      disabled={loading}
                      onClick={() => void runPrompt(item[lang], item.mode)}
                      className="min-h-[44px] w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-left text-xs font-medium leading-snug text-[var(--text-primary)] transition-colors hover:border-[var(--accent-emerald)] hover:bg-[var(--accent-emerald-soft)]/40 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-emerald)] disabled:opacity-50"
                    >
                      {item[lang]}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Quiet loading line (no bouncing dots) */}
          {loading && (
            <InlineNotice tone="info" role="status" className="px-4 py-3">
              {lang === 'es' ? 'Preparando una explicación clara...' : 'Preparing a clear answer...'}
            </InlineNotice>
          )}

          {requestError && (
            <InlineNotice tone="error" role="alert">
              {requestError}
            </InlineNotice>
          )}

          {/* Response area */}
          {!loading && response && (
            <div aria-live="polite">
              <TutorAnswerCard
                response={response}
                lang={lang}
                question={lastAsked || undefined}
                className="rounded-2xl border border-[var(--border-hairline)] p-4"
              />
            </div>
          )}

          {exchanges.length > 1 && (
            <details className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2.5">
              <summary className="cursor-pointer text-xs font-semibold text-[var(--text-secondary)]">
                {lang === 'es'
                  ? `Ver intercambios anteriores (${exchanges.length - 1})`
                  : `View earlier exchanges (${exchanges.length - 1})`}
              </summary>
              <div className="mt-2 max-h-44 space-y-2 overflow-y-auto overscroll-contain">
                {exchanges.slice(1).map((exchange) => (
                  <article key={exchange.id} className="rounded-lg bg-[var(--bg-surface)] p-2.5">
                    <p className="text-[11px] font-semibold text-[var(--text-primary)]">{exchange.question}</p>
                    <p className="mt-1 line-clamp-3 text-[11px] leading-relaxed text-[var(--text-secondary)]">{exchange.response.answer}</p>
                  </article>
                ))}
              </div>
            </details>
          )}

          {!loading && !response && (
            <p className="text-xs leading-relaxed text-[var(--text-muted)]">
              {modeCopy.helper}{' '}
              {lang === 'es'
                ? 'Tus datos de la pantalla de fondo no se pierden.'
                : 'Your work on the screen behind stays untouched.'}
            </p>
          )}
        </div>

        {/* Composer and compact single-row actions */}
        <div className="space-y-2.5 border-t border-[var(--border-hairline)] px-5 py-3">
          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <label htmlFor="tutor-drawer-input" className="sr-only">
              {lang === 'es' ? 'Escribe tu pregunta para el tutor' : 'Write your question for the tutor'}
            </label>
            <input
              ref={inputRef}
              id="tutor-drawer-input"
              type="text"
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder={
                modeCopy.placeholder
              }
              className="min-h-[44px] min-w-0 flex-1 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus-visible:outline-2 focus-visible:outline-[var(--accent-emerald)]"
            />
            <button
              type="submit"
              disabled={loading || !question.trim()}
              aria-label={lang === 'es' ? 'Enviar pregunta' : 'Send question'}
              className="fm-btn-gradient inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-2xl px-3.5 text-xs font-semibold disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>

          <div className="flex min-w-0 items-center gap-1">
            <button
              type="button"
              onClick={() => onOpenWorkspace(question.trim() || undefined)}
              className="inline-flex min-h-[38px] min-w-0 flex-1 items-center justify-center gap-1 rounded-xl border border-[var(--accent-emerald)]/35 bg-[var(--accent-emerald-soft)]/50 px-2.5 text-[11px] font-semibold text-[var(--accent-emerald)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
            >
              <span className="truncate">
                {lang === 'es' ? 'Abrir en espacio Tutor' : 'Open Tutor workspace'}
              </span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onOpenGlossary}
              aria-label={lang === 'es' ? 'Abrir glosario y biblioteca' : 'Open full glossary and library'}
              title={lang === 'es' ? 'Abrir glosario y biblioteca' : 'Open full glossary and library'}
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-lg px-2 text-[11px] font-semibold text-[var(--accent-emerald)] underline-offset-2 hover:bg-[var(--accent-emerald-soft)]/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
            >
              <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{lang === 'es' ? 'Glosario' : 'Glossary'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenPrivacy}
              className="min-h-[38px] shrink-0 rounded-lg px-2 text-[11px] font-medium text-[var(--text-muted)] underline-offset-2 hover:text-[var(--text-primary)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
            >
              {lang === 'es' ? 'Privacidad' : 'Privacy'}
            </button>
          </div>
        </div>
          </aside>
        </>
      ), document.body)}
    </>
  );
};
