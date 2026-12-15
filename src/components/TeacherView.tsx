import React, {useEffect, useRef, useState} from 'react';
import {AlertTriangle, ChevronDown, Search, Send, ShieldCheck} from 'lucide-react';
import type {AppState, GlossaryEntry, MentorMode, MentorResponse} from '../types/finance';
import {buildAnonymizedSummary} from '../services/financeService';
import {OFFLINE_GLOSSARY, UI_COPY} from '../services/i18nService';
import {
  TUTOR_MODE_TABS,
  askFinMentor,
  getContextualTutorPrompts,
} from '../services/mentorService';
import {
  getCountryPayrollPreset,
  getEffectiveAnnualPayments,
  getProfileCountryCode,
} from '../services/payrollService';
import {TutorCompassIcon} from './BrandLogo';

interface TeacherViewProps {
  state: AppState;
  onNavigatePrivacy: () => void;
  showFloatingTutor: boolean;
  onSetFloatingTutorVisible: (visible: boolean) => void;
}

export const TeacherView: React.FC<TeacherViewProps> = ({
  state,
  onNavigatePrivacy,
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

  const [mentorMode, setMentorMode] = useState<MentorMode>('concept_teacher');
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<MentorResponse | null>(null);

  const [glossarySearch, setGlossarySearch] = useState('');
  const [glossaryCat, setGlossaryCat] = useState<'all' | GlossaryEntry['category']>('all');
  const [expandedGlossaryIds, setExpandedGlossaryIds] = useState<Set<string>>(() => new Set());
  const [offerAmount, setOfferAmount] = useState('');
  const [offerMonths, setOfferMonths] = useState('');
  const [offerApr, setOfferApr] = useState('');
  const [offerInstallment, setOfferInstallment] = useState('');
  const [offerError, setOfferError] = useState('');
  const responseRef = useRef<HTMLDivElement | null>(null);

  const contextualPrompts = getContextualTutorPrompts(
    'teacher',
    activeCountry,
    annualPayments,
    mentorMode,
  );
  const habitAwareness = [
    debts.length > 0
      ? lang === 'es'
        ? `revisar mis ${debts.length} deuda${debts.length === 1 ? '' : 's'}`
        : `review my ${debts.length} debt${debts.length === 1 ? '' : 's'}`
      : lang === 'es'
        ? 'mantener mis deudas bajo control'
        : 'keep my debts under control',
    state.envelopes?.length
      ? lang === 'es'
        ? 'ajustar mis límites de gasto'
        : 'adjust my spending limits'
      : lang === 'es'
        ? 'definir límites para mis gastos'
        : 'set spending limits',
    state.savingsGoals?.length
      ? lang === 'es'
        ? 'avanzar en mis metas de ahorro'
        : 'make progress on my savings goals'
      : lang === 'es'
        ? 'elegir una meta de ahorro'
        : 'choose a savings goal',
    profile.liquidSavings > 0
      ? lang === 'es'
        ? 'fortalecer mi colchón de emergencia'
        : 'build up my emergency buffer'
      : lang === 'es'
        ? 'empezar un colchón de emergencia'
        : 'start an emergency buffer',
  ].join(lang === 'es' ? ', ' : ', ');
  const starterPrompts =
    mentorMode === 'habit_coach'
      ? contextualPrompts.map((prompt, index) =>
          index === 0
            ? {
                ...prompt,
                es: `Ayúdame a elegir mi siguiente paso. Prioriza ${habitAwareness} y considera mis ${annualPayments} pagos anuales en ${countryPreset.countryLabel.es}.`,
                en: `Help me choose my next step. Prioritize ${habitAwareness} and consider my ${annualPayments} annual payments in ${countryPreset.countryLabel.en}.`,
              }
            : prompt,
        )
      : contextualPrompts;
  const modeCopy = {
    concept_teacher: {
      caption: lang === 'es' ? 'Preguntas para aprender' : 'Questions to learn',
      placeholder:
        lang === 'es'
          ? '¿Qué concepto financiero quieres entender?'
          : 'Which financial concept would you like explained?',
      helper:
        lang === 'es'
          ? 'Aprende con ejemplos sencillos y adaptados a tu país.'
          : 'Learn with simple examples adapted to your country.',
    },
    bank_offer: {
      caption: lang === 'es' ? 'Preguntas para revisar ofertas' : 'Questions to review offers',
      placeholder:
        lang === 'es'
          ? 'Describe el monto, plazo o cuota de una oferta...'
          : 'Describe an offer amount, term, or payment...',
      helper:
        lang === 'es'
          ? 'Compara el costo total y revisa las condiciones antes de aceptar.'
          : 'Compare total cost and check the terms before accepting.',
    },
    habit_coach: {
      caption: lang === 'es' ? 'Ideas para tu siguiente paso' : 'Ideas for your next step',
      placeholder:
        lang === 'es'
          ? '¿Qué acción pequeña puedo tomar esta semana?'
          : 'What small action can I take this week?',
      helper:
        lang === 'es'
          ? 'Elige una acción realista para tus deudas, gastos o metas.'
          : 'Choose a realistic action for your debts, spending, or goals.',
    },
  }[mentorMode];

  const runPrompt = async (q: string, chosenMode: MentorMode) => {
    const trimmed = q.trim();
    if (!trimmed) return;
    setLoading(true);
    setMentorMode(chosenMode);
    setQuestion(trimmed);
    const anonymizedSummary = buildAnonymizedSummary(profile, transactions, debts, subscriptions);
    const res = await askFinMentor(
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
    setResponse(res);
    setLoading(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runPrompt(question, mentorMode);
  };

  useEffect(() => {
    if (response && !loading) {
      responseRef.current?.scrollIntoView({behavior: 'smooth', block: 'center'});
    }
  }, [response, loading]);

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

  const toggleGlossaryDetails = (id: string) => {
    setExpandedGlossaryIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleAskAboutGlossary = (item: GlossaryEntry) => {
    const chosenMode: MentorMode = item.category === 'debt' ? 'bank_offer' : 'concept_teacher';
    const questionText =
      lang === 'es'
        ? `Explícame ${item.term.es}. Usa este ejemplo: ${item.realExample.es}${item.redFlag ? ` También explica esta alerta: ${item.redFlag.es}` : ''}`
        : `Explain ${item.term.en}. Use this example: ${item.realExample.en}${item.redFlag ? ` Also explain this warning: ${item.redFlag.en}` : ''}`;
    void runPrompt(questionText, chosenMode);
  };

  const filteredGlossary = OFFLINE_GLOSSARY.filter((entry) => {
    const matchesCat = glossaryCat === 'all' || entry.category === glossaryCat;
    const text = [
      entry.term.es,
      entry.term.en,
      entry.plainExplanation.es,
      entry.plainExplanation.en,
      entry.realExample.es,
      entry.realExample.en,
      entry.redFlag?.es ?? '',
      entry.redFlag?.en ?? '',
    ]
      .join(' ')
      .toLowerCase();
    return matchesCat && text.includes(glossarySearch.toLowerCase());
  });

  return (
    <div className="space-y-6">
      {/* Ask the Tutor & Second Opinion */}
      <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <TutorCompassIcon size={24} className="mt-0.5 text-[var(--accent-emerald)]" />
            <div>
              <p className="text-xs font-medium text-[var(--accent-emerald)]">
                {!profile.privacySettings.localOnly && profile.privacySettings.aiEnabled
                  ? lang === 'es'
                    ? 'Tutor en línea · envía tu consulta (sin datos bancarios detectados) y resumen agregado'
                    : 'Online tutor · sends your question (detected PII scrubbed) & aggregated summary'
                  : lang === 'es'
                    ? 'Modo sin conexión · Guía exacta guardada en este equipo'
                    : 'Offline mode · Exact built-in guide on this device'}
              </p>
              <h1 className="mt-1 font-display text-xl font-bold">
                {lang === 'es'
                  ? 'Pregunta al tutor FinMentor y revisa ofertas'
                  : 'Ask the FinMentor tutor & check bank offers'}
              </h1>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                {lang === 'es'
                  ? 'Aprende cualquier concepto cotidiano o financiero en español sencillo y revisa préstamos antes de firmar.'
                  : 'Get plain-language answers for beginners plus an honest second opinion on loans and offers.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onNavigatePrivacy}
            className="min-h-[38px] self-start rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium hover:border-[var(--accent-emerald)] whitespace-nowrap"
          >
            {lang === 'es' ? 'Ajustar privacidad' : 'Privacy settings'}
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3">
          <div>
            <p className="text-xs font-medium text-[var(--text-primary)]">
              {UI_COPY[lang].floatingTutor.show}
            </p>
            <p className="text-[11px] text-[var(--text-muted)]">
              {UI_COPY[lang].floatingTutor.availableOutsideTutor}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={showFloatingTutor}
            aria-label={UI_COPY[lang].floatingTutor.show}
            onClick={() => onSetFloatingTutorVisible(!showFloatingTutor)}
            className={`inline-flex min-h-[40px] min-w-[72px] items-center justify-center rounded-full border px-3 text-xs font-semibold transition-colors ${
              showFloatingTutor
                ? 'border-[var(--accent-emerald)] bg-[var(--accent-emerald-soft)] text-[var(--accent-positive)]'
                : 'border-[var(--border-control)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
            }`}
          >
            {showFloatingTutor ? UI_COPY[lang].floatingTutor.enabled : UI_COPY[lang].floatingTutor.disabled}
          </button>
        </div>

        {/* Mode Tabs */}
        <div
          role="tablist"
          aria-label={lang === 'es' ? 'Modo de ayuda del tutor' : 'Tutor help mode'}
          className="mt-4 grid grid-cols-3 gap-1.5 rounded-xl bg-[var(--bg-subtle)] p-1"
        >
          {TUTOR_MODE_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={mentorMode === tab.id}
              onClick={() => setMentorMode(tab.id)}
              className={`min-h-[40px] min-w-0 rounded-lg px-1.5 py-1.5 text-center text-[11px] font-semibold leading-tight transition-colors ${
                mentorMode === tab.id
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tab[lang]}
            </button>
          ))}
        </div>

        {/* Mode-aware starter question buttons */}
        <div className="mt-4">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            {modeCopy.caption}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {starterPrompts.map((sp) => (
              <button
                key={sp.id}
                type="button"
                onClick={() => void runPrompt(sp[lang], mentorMode)}
                className="min-h-[38px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-left text-xs font-medium hover:border-[var(--accent-emerald)]"
              >
                {sp[lang]}
              </button>
            ))}
          </div>
        </div>

        {mentorMode === 'bank_offer' && (
          <details className="mt-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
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

        <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-2.5 sm:flex-row">
          <label htmlFor="mentor-question" className="sr-only">
            {lang === 'es' ? 'Escribe tu pregunta financiera' : 'Ask a financial question'}
          </label>
          <input
            id="mentor-question"
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={modeCopy.placeholder}
            className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm focus-visible:outline-2 focus-visible:outline-[var(--accent-emerald)]"
          />
          <button
            type="submit"
            disabled={loading}
            className="fm-btn-gradient inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-5 py-2 text-xs font-semibold disabled:opacity-60 whitespace-nowrap"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {loading
                ? lang === 'es'
                  ? 'Pensando...'
                  : 'Checking...'
                : lang === 'es'
                  ? 'Preguntar'
                  : 'Ask tutor'}
            </span>
          </button>
        </form>
        <p className="mt-2 text-xs text-[var(--text-muted)]">{modeCopy.helper}</p>

        {response && (
          <div
            ref={responseRef}
            id="mentor-answer-card"
            className="mt-5 scroll-mt-24 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
              <span className="font-medium text-[var(--accent-emerald)]">
                {response.source === 'gemini_api'
                  ? lang === 'es'
                    ? 'Tutor en línea · resumen agregado (sin cuentas ni nombres)'
                    : 'Online tutor · aggregated summary (no account numbers)'
                  : lang === 'es'
                    ? 'Guía exacta sin conexión'
                    : 'Exact offline guide'}
              </span>
            </div>

            <p className="mt-2 text-sm leading-relaxed text-[var(--text-primary)]">
              {response.answer}
            </p>

            <div className="mt-3 rounded-lg bg-[var(--accent-emerald-soft)] p-3 font-mono text-xs font-semibold text-[var(--accent-emerald)]">
              {response.mathHighlight}
            </div>

            {response.keyTakeaways.length > 0 && (
              <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-[var(--text-secondary)]">
                {response.keyTakeaways.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            )}

            {response.warningFlag && (
              <div className="mt-3 flex items-start gap-2 rounded-lg bg-[var(--accent-terracotta-soft)] p-3 text-xs text-[var(--accent-terracotta)]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{response.warningFlag}</span>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Localized Offline Financial Glossary */}
      <section
        id="glossary-section"
        className="scroll-mt-20 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
      >
        <div className="flex min-w-0 flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-2.5">
            <TutorCompassIcon size={22} />
            <div>
              <h2 className="font-display text-lg font-semibold">
                {lang === 'es'
                  ? 'Glosario y biblioteca sin conexión'
                  : 'Offline glossary & library'}
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                {lang === 'es'
                  ? 'Disponible aunque no tengas internet: desde gastos hormiga y tandas hasta S&P 500 y bonos.'
                  : 'Always available offline: from micro-leaks and savings circles to index funds and government bonds.'}
              </p>
            </div>
          </div>

          <div className="flex min-w-0 flex-col gap-2">
            <div className="relative w-full md:w-auto">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <label htmlFor="glossary-search" className="sr-only">
                {lang === 'es' ? 'Buscar término' : 'Search glossary'}
              </label>
              <input
                id="glossary-search"
                type="text"
                value={glossarySearch}
                onChange={(e) => setGlossarySearch(e.target.value)}
                placeholder={lang === 'es' ? 'Buscar término...' : 'Search term...'}
                className="min-h-[38px] w-full min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] pl-8 pr-3 text-xs md:w-56"
              />
            </div>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={lang === 'es' ? 'Categorías del glosario' : 'Glossary categories'}>
          {[
            {id: 'all', es: 'Todos', en: 'All'},
            {id: 'informal', es: 'Día a día', en: 'Everyday'},
            {id: 'debt', es: 'Deudas y alertas', en: 'Debt & warnings'},
            {id: 'formal', es: 'Conceptos clave', en: 'Core concepts'},
            {id: 'investing', es: 'Inversión', en: 'Investing'},
          ].map((category) => (
            <button
              key={category.id}
              type="button"
              aria-pressed={glossaryCat === category.id}
              onClick={() => setGlossaryCat(category.id as 'all' | GlossaryEntry['category'])}
              className={`min-h-[36px] rounded-full border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-emerald)] ${
                glossaryCat === category.id
                  ? 'border-[var(--accent-emerald)] bg-[var(--accent-emerald-soft)] text-[var(--text-primary)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--accent-emerald)]'
              }`}
            >
              {category[lang]}
            </button>
          ))}
        </div>

        <p className="mt-3 text-xs text-[var(--text-muted)]" aria-live="polite">
          {lang === 'es'
            ? `${filteredGlossary.length} ${filteredGlossary.length === 1 ? 'resultado' : 'resultados'}`
            : `${filteredGlossary.length} ${filteredGlossary.length === 1 ? 'result' : 'results'}`}
        </p>

        {filteredGlossary.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-5 text-center">
            <p className="text-sm font-medium text-[var(--text-primary)]">
              {lang === 'es' ? 'No encontramos términos' : 'No terms found'}
            </p>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {lang === 'es'
                ? 'Prueba otra búsqueda o limpia los filtros.'
                : 'Try another search or clear the filters.'}
            </p>
            <button
              type="button"
              onClick={() => {
                setGlossarySearch('');
                setGlossaryCat('all');
              }}
              className="fm-btn-secondary mt-3 min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold"
            >
              {lang === 'es' ? 'Limpiar filtros' : 'Clear filters'}
            </button>
          </div>
        ) : (
        <div className="mt-4 grid min-w-0 gap-4 md:grid-cols-2">
          {filteredGlossary.map((item) => (
            <article
              key={item.id}
              className="min-w-0 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4"
            >
              <p className="text-[11px] font-medium text-[var(--text-muted)]">
                {item.category === 'informal'
                  ? lang === 'es'
                    ? 'Economía cotidiana'
                    : 'Everyday finance'
                  : item.category === 'debt'
                    ? lang === 'es'
                      ? 'Deuda y protección'
                      : 'Debt defense'
                    : item.category === 'investing'
                      ? lang === 'es'
                        ? 'Alternativas'
                        : 'Alternatives'
                      : lang === 'es'
                        ? 'Concepto clave'
                        : 'Core concept'}
              </p>
              <h3 className="mt-1 font-display text-base font-semibold">{item.term[lang]}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                {item.plainExplanation[lang]}
              </p>
              <button
                type="button"
                aria-expanded={expandedGlossaryIds.has(item.id)}
                aria-controls={`glossary-details-${item.id}`}
                onClick={() => toggleGlossaryDetails(item.id)}
                className="mt-3 inline-flex min-h-[36px] items-center gap-1.5 text-left text-xs font-semibold text-[var(--accent-emerald)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
              >
                <span>
                  {expandedGlossaryIds.has(item.id)
                    ? lang === 'es'
                      ? 'Ocultar señales y ejemplo'
                      : 'Hide warning signs and example'
                    : lang === 'es'
                      ? 'Revisar señales de alerta y ejemplo'
                      : 'Check warning signs and example'}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 shrink-0 transition-transform ${expandedGlossaryIds.has(item.id) ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>
              {expandedGlossaryIds.has(item.id) && (
                <div
                  id={`glossary-details-${item.id}`}
                  className="mt-2 space-y-2 rounded-lg bg-[var(--bg-surface)] p-3"
                >
                  {item.redFlag && (
                    <p className="flex min-w-0 items-start gap-1.5 text-[11px] font-medium text-[var(--accent-terracotta)]">
                      <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{item.redFlag[lang]}</span>
                    </p>
                  )}
                  {!item.redFlag && (
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {lang === 'es'
                        ? 'Este concepto no tiene una señal de alerta específica.'
                        : 'No specific warning sign is listed for this concept.'}
                    </p>
                  )}
                  <div>
                    <p className="text-[11px] font-semibold text-[var(--text-secondary)]">
                      {lang === 'es' ? 'Ejemplo paso a paso' : 'Example step by step'}
                    </p>
                    <ol className="mt-1 list-decimal space-y-1 pl-4 font-mono text-[11px] leading-relaxed tabular-nums text-[var(--accent-emerald)]">
                      {item.realExample[lang].split(/\s+=\s+/).map((step, index) => (
                        <li key={`${item.id}-example-${index}`} className="break-words">
                          {step}
                        </li>
                      ))}
                    </ol>
                  </div>
                </div>
              )}
              <button
                type="button"
                onClick={() => handleAskAboutGlossary(item)}
                disabled={loading}
                className="fm-btn-secondary mt-3 inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                {lang === 'es' ? 'Preguntar al Tutor' : 'Ask Tutor about this'}
              </button>
            </article>
          ))}
        </div>
        )}
      </section>
    </div>
  );
};
