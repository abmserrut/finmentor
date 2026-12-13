import React, {useState} from 'react';
import {AlertTriangle, Search, Send, ShieldCheck} from 'lucide-react';
import type {AppState, GlossaryEntry, MentorMode, MentorResponse} from '../types/finance';
import {buildAnonymizedSummary} from '../services/financeService';
import {OFFLINE_GLOSSARY} from '../services/i18nService';
import {TUTOR_MODE_TABS, askFinMentor} from '../services/mentorService';
import {TutorCompassIcon} from './BrandLogo';

interface TeacherViewProps {
  state: AppState;
  onNavigatePrivacy: () => void;
}

const STARTER_PROMPTS = [
  {
    mode: 'bank_offer' as MentorMode,
    es: 'Evalúa un préstamo de auto a 72 meses con salario quincenal',
    en: 'Evaluate a 72-month car loan on a bi-weekly salary',
  },
  {
    mode: 'bank_offer' as MentorMode,
    es: '¿Me conviene invertir o pagar primero mi tarjeta al 24%?',
    en: 'Should I invest or pay my 24% credit card first?',
  },
  {
    mode: 'concept_teacher' as MentorMode,
    es: '¿Cómo funcionan las tandas y qué riesgo tienen?',
    en: 'How do rotating savings circles (tandas) work and what are the risks?',
  },
  {
    mode: 'concept_teacher' as MentorMode,
    es: 'Explícame qué es un fondo del S&P 500 frente a uno del banco',
    en: 'Explain an S&P 500 index fund vs. a retail bank fund',
  },
];

export const TeacherView: React.FC<TeacherViewProps> = ({state, onNavigatePrivacy}) => {
  const {profile, transactions, debts, subscriptions} = state;
  const lang = profile.language;

  const [mentorMode, setMentorMode] = useState<MentorMode>('concept_teacher');
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<MentorResponse | null>(null);

  const [glossarySearch, setGlossarySearch] = useState('');
  const [glossaryCat, setGlossaryCat] = useState<'all' | GlossaryEntry['category']>('all');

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

  const filteredGlossary = OFFLINE_GLOSSARY.filter((entry) => {
    const matchesCat = glossaryCat === 'all' || entry.category === glossaryCat;
    const text = `${entry.term.es} ${entry.term.en} ${entry.plainExplanation.es} ${entry.plainExplanation.en}`.toLowerCase();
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

        {/* Mode Tabs */}
        <div className="mt-4 flex flex-wrap gap-1.5 rounded-xl bg-[var(--bg-subtle)] p-1">
          {TUTOR_MODE_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMentorMode(tab.id)}
              className={`min-h-[38px] flex-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                mentorMode === tab.id
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tab[lang]}
            </button>
          ))}
        </div>

        {/* Starter Question Buttons */}
        <div className="mt-4">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            {lang === 'es' ? 'Preguntas frecuentes en un toque:' : 'Popular starter questions:'}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {STARTER_PROMPTS.map((sp) => (
              <button
                key={sp.en}
                type="button"
                onClick={() => void runPrompt(sp[lang], sp.mode)}
                className="min-h-[38px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-left text-xs font-medium hover:border-[var(--accent-emerald)]"
              >
                {sp[lang]}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-2.5 sm:flex-row">
          <label htmlFor="mentor-question" className="sr-only">
            {lang === 'es' ? 'Escribe tu pregunta financiera' : 'Ask a financial question'}
          </label>
          <input
            id="mentor-question"
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={
              lang === 'es'
                ? 'Ej. ¿Qué significa interés compuesto o cómo evitar pagos mínimos?'
                : 'e.g. What is compound interest or should I take a 0% store financing plan?'
            }
            className="min-h-[44px] flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm focus-visible:outline-2 focus-visible:outline-[var(--accent-emerald)]"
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

        {response && (
          <div className="mt-5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-5">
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
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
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

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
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
                className="min-h-[38px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] pl-8 pr-3 text-xs"
              />
            </div>

            <select
              aria-label={lang === 'es' ? 'Filtrar tema del glosario' : 'Filter glossary topic'}
              value={glossaryCat}
              onChange={(e) => setGlossaryCat(e.target.value as 'all' | GlossaryEntry['category'])}
              className="min-h-[38px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-xs"
            >
              <option value="all">{lang === 'es' ? 'Todos los temas' : 'All topics'}</option>
              <option value="informal">{lang === 'es' ? 'Día a día / Informal' : 'Everyday / Informal'}</option>
              <option value="debt">{lang === 'es' ? 'Deudas y alertas' : 'Debt & warnings'}</option>
              <option value="formal">{lang === 'es' ? 'Conceptos clave' : 'Core concepts'}</option>
              <option value="investing">{lang === 'es' ? 'Inversión' : 'Investing'}</option>
            </select>
          </div>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {filteredGlossary.map((item) => (
            <article
              key={item.id}
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4"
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
              <p className="mt-2 font-mono text-[11px] tabular-nums text-[var(--accent-emerald)]">
                {item.realExample[lang]}
              </p>
              {item.redFlag && (
                <p className="mt-2 flex items-start gap-1.5 text-[11px] font-medium text-[var(--accent-terracotta)]">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{item.redFlag[lang]}</span>
                </p>
              )}
            </article>
          ))}
        </div>
      </section>
    </div>
  );
};
