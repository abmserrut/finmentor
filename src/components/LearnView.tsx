import React, {useMemo, useState} from 'react';
import {BookOpen, ChevronDown, Lightbulb, Search, Send, ShieldCheck} from 'lucide-react';
import type {AppState, GlossaryEntry} from '../types/finance';
import {OFFLINE_GLOSSARY} from '../services/i18nService';
import {TutorCompassIcon} from './BrandLogo';

interface LearnViewProps {
  state: AppState;
  onAskTutor: (prompt: string) => void;
}

type LearnSection = 'glossary' | 'tips';

const LEARNING_TIPS = [
  {
    id: 'small-cushion',
    title: {es: 'Empieza con un colchón pequeño', en: 'Start with a small cushion'},
    summary: {
      es: 'Una primera meta alcanzable puede ayudarte a cubrir un gasto inesperado.',
      en: 'A first reachable goal can help cover an unexpected expense.',
    },
    detail: {
      es: 'Elige una cantidad que puedas separar en cada pago. Cuando la alcances, decide si quieres aumentarla según tus gastos esenciales.',
      en: 'Choose an amount you can set aside each payday. Once you reach it, decide whether to grow it based on your essential costs.',
    },
    prompt: {
      es: 'Ayúdame a elegir una primera meta pequeña para mi colchón de emergencia.',
      en: 'Help me choose a small first goal for my emergency cushion.',
    },
  },
  {
    id: 'total-borrowing-cost',
    title: {es: 'Mira el costo completo de un préstamo', en: 'Look at the full cost of a loan'},
    summary: {
      es: 'Compara el total que pagarás, no solo el monto de la cuota.',
      en: 'Compare the total you will pay, not only the amount of each payment.',
    },
    detail: {
      es: 'Revisa la tasa, los cargos, el plazo y si la cuota cabe después de tus gastos esenciales.',
      en: 'Check the rate, fees, term, and whether the payment fits after your essential costs.',
    },
    prompt: {
      es: '¿Qué debo comparar para entender el costo completo de una oferta de préstamo?',
      en: 'What should I compare to understand the full cost of a loan offer?',
    },
  },
  {
    id: 'weekly-check-in',
    title: {es: 'Haz una revisión breve cada semana', en: 'Do a short weekly check-in'},
    summary: {
      es: 'Unos minutos pueden mostrarte qué gastos cambiaron y qué viene después.',
      en: 'A few minutes can show which costs changed and what is coming next.',
    },
    detail: {
      es: 'Revisa tus gastos recientes, los pagos próximos y una acción sencilla para la semana.',
      en: 'Review recent spending, upcoming payments, and one simple action for the week.',
    },
    prompt: {
      es: 'Propón una revisión financiera semanal sencilla que pueda mantener.',
      en: 'Suggest a simple weekly money check-in I can keep up with.',
    },
  },
  {
    id: 'subscriptions',
    title: {es: 'Revisa tus suscripciones', en: 'Review your subscriptions'},
    summary: {
      es: 'Los pagos pequeños que se repiten también ocupan espacio en tu presupuesto.',
      en: 'Small recurring payments also take up room in your budget.',
    },
    detail: {
      es: 'Anota cuáles usas, cuándo se cobran y si puedes pausar alguna por un tiempo.',
      en: 'Note which ones you use, when they renew, and whether you can pause any for a while.',
    },
    prompt: {
      es: 'Ayúdame a revisar mis suscripciones sin cancelar algo que sí necesito.',
      en: 'Help me review my subscriptions without canceling something I need.',
    },
  },
  {
    id: 'separate-needs',
    title: {es: 'Separa lo esencial de lo flexible', en: 'Separate essentials from flexible costs'},
    summary: {
      es: 'Ver cada grupo por separado ayuda a decidir qué puedes ajustar.',
      en: 'Seeing each group separately helps you decide what you can adjust.',
    },
    detail: {
      es: 'Empieza por vivienda, comida, transporte y salud. Luego revisa los gastos que puedes cambiar con más facilidad.',
      en: 'Start with housing, food, transport, and health. Then review costs that are easier to change.',
    },
    prompt: {
      es: 'Ayúdame a separar mis gastos esenciales de los flexibles con un ejemplo sencillo.',
      en: 'Help me separate essential costs from flexible ones with a simple example.',
    },
  },
];

export const LearnView: React.FC<LearnViewProps> = ({state, onAskTutor}) => {
  const lang = state.profile.language;
  const [section, setSection] = useState<LearnSection>('glossary');
  const [glossarySearch, setGlossarySearch] = useState('');
  const [glossaryCat, setGlossaryCat] = useState<'all' | GlossaryEntry['category']>('all');
  const [expandedGlossaryIds, setExpandedGlossaryIds] = useState<Set<string>>(() => new Set());
  const [expandedTipIds, setExpandedTipIds] = useState<Set<string>>(() => new Set());

  const filteredGlossary = useMemo(() => OFFLINE_GLOSSARY.filter((entry) => {
    const matchesCategory = glossaryCat === 'all' || entry.category === glossaryCat;
    const text = [
      entry.term.es,
      entry.term.en,
      entry.plainExplanation.es,
      entry.plainExplanation.en,
      entry.realExample.es,
      entry.realExample.en,
      entry.redFlag?.es ?? '',
      entry.redFlag?.en ?? '',
    ].join(' ').toLowerCase();
    return matchesCategory && text.includes(glossarySearch.toLowerCase());
  }), [glossaryCat, glossarySearch]);

  const toggleId = (id: string, setter: React.Dispatch<React.SetStateAction<Set<string>>>) => {
    setter((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="space-y-5">
      <header className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]">
            <BookOpen className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-xl font-bold">{lang === 'es' ? 'Aprende' : 'Learn'}</h1>
            <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
              {lang === 'es'
                ? 'Consulta conceptos y encuentra ideas prácticas para tus decisiones de cada día.'
                : 'Look up concepts and find practical ideas for everyday money decisions.'}
            </p>
          </div>
        </div>
        <div role="tablist" aria-label={lang === 'es' ? 'Secciones de Aprende' : 'Learn sections'} className="mt-4 flex gap-2">
          {([
            {id: 'glossary', label: lang === 'es' ? 'Glosario' : 'Glossary'},
            {id: 'tips', label: lang === 'es' ? 'Tips y guías' : 'Tips & guides'},
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={section === tab.id}
              onClick={() => setSection(tab.id)}
              className={`min-h-[40px] rounded-xl px-4 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)] ${section === tab.id ? 'bg-[var(--accent-emerald)] text-[var(--btn-primary-text)]' : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      {section === 'glossary' ? (
        <section id="glossary-section" className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5">
          <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-2.5">
              <TutorCompassIcon size={22} />
              <div className="min-w-0">
                <h2 className="font-display text-lg font-semibold">
                  {lang === 'es' ? 'Glosario sin conexión' : 'Offline glossary'}
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  {lang === 'es'
                    ? 'Disponible sin internet, con ejemplos y señales de alerta.'
                    : 'Available offline, with examples and warning signs.'}
                </p>
              </div>
            </div>
            <div className="relative w-full sm:w-auto">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden="true" />
              <label htmlFor="learn-glossary-search" className="sr-only">
                {lang === 'es' ? 'Buscar término' : 'Search glossary'}
              </label>
              <input
                id="learn-glossary-search"
                type="search"
                value={glossarySearch}
                onChange={(event) => setGlossarySearch(event.target.value)}
                placeholder={lang === 'es' ? 'Buscar término...' : 'Search term...'}
                className="min-h-[40px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] pl-8 pr-3 text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)] sm:w-56"
              />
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
                className={`min-h-[36px] rounded-full border px-3 py-1.5 text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-emerald)] ${glossaryCat === category.id ? 'border-[var(--accent-emerald)] bg-[var(--accent-emerald-soft)] text-[var(--text-primary)]' : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--accent-emerald)]'}`}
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
                {lang === 'es' ? 'Prueba otra búsqueda o limpia los filtros.' : 'Try another search or clear the filters.'}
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
              {filteredGlossary.map((item) => {
                const expanded = expandedGlossaryIds.has(item.id);
                return (
                  <article
                    key={item.id}
                    aria-labelledby={`learn-glossary-term-${item.id}`}
                    className="min-w-0 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 transition-colors hover:border-[var(--accent-emerald)]/60 focus-within:border-[var(--accent-emerald)] focus-within:ring-1 focus-within:ring-[var(--accent-emerald)]/30"
                  >
                    <p className="text-[11px] font-medium text-[var(--text-muted)]">
                      {item.category === 'informal'
                        ? lang === 'es' ? 'Economía cotidiana' : 'Everyday finance'
                        : item.category === 'debt'
                          ? lang === 'es' ? 'Deuda y protección' : 'Debt defense'
                          : item.category === 'investing'
                            ? lang === 'es' ? 'Alternativas' : 'Alternatives'
                            : lang === 'es' ? 'Concepto clave' : 'Core concept'}
                    </p>
                    <h3
                      id={`learn-glossary-term-${item.id}`}
                      className="mt-1 font-display text-base font-semibold break-words"
                    >
                      {item.term[lang]}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">{item.plainExplanation[lang]}</p>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      aria-expanded={expanded}
                      aria-controls={`learn-glossary-details-${item.id}`}
                      onClick={() => toggleId(item.id, setExpandedGlossaryIds)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md text-left text-xs font-semibold text-[var(--accent-emerald)] underline-offset-4 transition-colors hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
                    >
                      <span>
                        {expanded
                          ? lang === 'es' ? 'Ocultar señales y ejemplo' : 'Hide warning signs and example'
                          : lang === 'es' ? 'Revisar señales de alerta y ejemplo' : 'Check warning signs and example'}
                      </span>
                      <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition-transform ${expanded ? 'rotate-180' : ''}`} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onAskTutor(buildGlossaryQuestion(item, lang))}
                      className="fm-btn-secondary shrink-0 inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
                    >
                      <Send className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{lang === 'es' ? 'Preguntar al Tutor' : 'Ask Tutor about this'}</span>
                    </button>
                    </div>
                    {expanded && (
                      <div id={`learn-glossary-details-${item.id}`} className="mt-2 space-y-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
                        {item.redFlag ? (
                          <p className="flex min-w-0 items-start gap-1.5 text-[11px] font-medium text-[var(--accent-terracotta)]">
                            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span className="min-w-0 break-words">{item.redFlag[lang]}</span>
                          </p>
                        ) : (
                          <p className="text-[11px] text-[var(--text-muted)]">
                            {lang === 'es' ? 'Este concepto no tiene una señal de alerta específica.' : 'No specific warning sign is listed for this concept.'}
                          </p>
                        )}
                        <div>
                          <p className="text-[11px] font-semibold text-[var(--text-secondary)]">
                            {lang === 'es' ? 'Ejemplo paso a paso' : 'Example step by step'}
                          </p>
                          <ol className="mt-1 list-decimal space-y-1 pl-4 font-mono text-[11px] leading-relaxed tabular-nums text-[var(--accent-emerald)]">
                            {item.realExample[lang].split(/\s+=\s+/).map((step, index) => (
                              <li key={`${item.id}-example-${index}`} className="break-words">{step}</li>
                            ))}
                          </ol>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      ) : (
        <section className="grid min-w-0 gap-3 sm:grid-cols-2">
          {LEARNING_TIPS.map((tip) => {
            const expanded = expandedTipIds.has(tip.id);
            return (
              <article
                key={tip.id}
                className="min-w-0 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 transition-colors hover:border-[var(--accent-emerald)]/60 focus-within:border-[var(--accent-emerald)] focus-within:ring-1 focus-within:ring-[var(--accent-emerald)]/30 sm:p-5"
              >
                <div className="flex items-start gap-3">
                  <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-ochre)]" aria-hidden="true" />
                  <div className="min-w-0">
                    <h2 className="font-display text-base font-semibold">{tip.title[lang]}</h2>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">{tip.summary[lang]}</p>
                  </div>
                </div>
                {expanded && (
                  <div className="mt-3 rounded-xl bg-[var(--bg-canvas)] p-3">
                    <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{tip.detail[lang]}</p>
                    <button
                      type="button"
                      onClick={() => onAskTutor(tip.prompt[lang])}
                      className="fm-btn-secondary mt-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
                    >
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      {lang === 'es' ? 'Preguntar al Tutor' : 'Ask the Tutor'}
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => toggleId(tip.id, setExpandedTipIds)}
                  className="mt-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-md text-xs font-semibold text-[var(--accent-emerald)] underline-offset-4 transition-colors hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
                >
                  {expanded
                    ? lang === 'es' ? 'Ver menos' : 'Show less'
                    : lang === 'es' ? 'Ver consejo' : 'Read tip'}
                  <ChevronDown className={`h-3.5 w-3.5 transition-transform ${expanded ? 'rotate-180' : ''}`} aria-hidden="true" />
                </button>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
};

function buildGlossaryQuestion(item: GlossaryEntry, lang: 'es' | 'en'): string {
  return lang === 'es'
    ? `Explícame ${item.term.es}. Usa este ejemplo: ${item.realExample.es}${item.redFlag ? ` También explica esta alerta: ${item.redFlag.es}` : ''}`
    : `Explain ${item.term.en}. Use this example: ${item.realExample.en}${item.redFlag ? ` Also explain this warning: ${item.redFlag.en}` : ''}`;
}
