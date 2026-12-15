import React, {useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {CheckCircle2, ChevronLeft, ChevronRight, X} from 'lucide-react';
import type {LanguageCode} from '../types/finance';
import {useDialog} from '../hooks/useDialog';

interface AppTourModalProps {
  isOpen: boolean;
  lang: LanguageCode;
  onClose: () => void;
}

const TOUR_STEPS = [
  {
    title: {
      es: '1. Tu presupuesto real sin culpa ni extremos',
      en: '1. Real-life spending buckets without guilt',
    },
    body: {
      es: 'En Inicio ves tu dinero por quincena o mes dividido en vivienda, supermercado, transporte diario (Metro, bus y gasolina ocasional), salud y tu fondo de ocio sin culpa.',
      en: 'Overview organizes each paycheck into housing and utilities, groceries, daily commute (transit plus weekend fuel), health, and a protected guilt-free fun fund.',
    },
  },
  {
    title: {
      es: '2. Importación privada y rotación de suscripciones',
      en: '2. Private statement import & subscription rotation',
    },
    body: {
      es: 'Sube o prueba un extracto bancario sin entregar contraseñas: ocultamos números de cuenta, descartamos el archivo al instante, detectamos gastos hormiga y te ayudamos a pausar suscripciones que no usas.',
      en: 'Import or test a bank file with zero bank logins: account numbers are hidden, the original file is discarded right away, micro-leaks are flagged, and rotating subscriptions saves money all year.',
    },
  },
  {
    title: {
      es: '3. Simulador de deudas y escalera de ahorro',
      en: '3. Debt payoff comparison & savings ladder',
    },
    body: {
      es: 'Compara si te conviene pagar primero la deuda más cara o la más pequeña, revisa alternativas reales en tu país y consulta los reguladores oficiales antes de invertir.',
      en: 'Compare paying off your highest-interest debt first versus your smallest balance, explore regional alternatives beyond 0% checking, and verify official regulators first.',
    },
  },
  {
    title: {
      es: '4. Tutor claro y control total de tu privacidad',
      en: '4. Plain-language tutor & real privacy controls',
    },
    body: {
      es: 'Pregunta sobre tandas, fondos indexados o una oferta de préstamo antes de firmar. También funciona sin internet gracias al glosario integrado.',
      en: 'Ask plain-language questions about savings circles, index funds, or a bank loan offer before signing. Everything also works offline with the built-in glossary.',
    },
  },
];

export const AppTourModal: React.FC<AppTourModalProps> = ({isOpen, lang, onClose}) => {
  const [stepIndex, setStepIndex] = useState(0);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialog({dialogRef, isOpen, onClose});
  if (!isOpen) return null;

  const step = TOUR_STEPS[stepIndex];
  const isLast = stepIndex === TOUR_STEPS.length - 1;

  return createPortal((
    <div
      ref={dialogRef}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tour-modal-title"
    >
      <div className="max-h-[90dvh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[var(--accent-emerald)]">
              {lang === 'es' ? 'Guía rápida en 60 segundos' : '60-second quick tour'} ·{' '}
              <span className="font-mono tabular-nums">
                {stepIndex + 1}/{TOUR_STEPS.length}
              </span>
            </p>
            <h2 id="tour-modal-title" className="mt-1 font-display text-xl font-semibold">
              {step.title[lang]}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'es' ? 'Cerrar guía rápida' : 'Close quick tour'}
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-[var(--text-secondary)]">
          {step.body[lang]}
        </p>

        {/* Progress segments */}
        <div className="mt-6 flex gap-2" aria-hidden="true">
          {TOUR_STEPS.map((_, idx) => (
            <div
              key={idx}
              className={`h-1.5 flex-1 rounded-full transition-colors ${
                idx <= stepIndex ? 'bg-[var(--accent-emerald)]' : 'bg-[var(--bg-subtle)]'
              }`}
            />
          ))}
        </div>

        <div className="mt-6 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-3 py-2 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            {lang === 'es' ? 'Omitir guía' : 'Skip tour'}
          </button>

          <div className="flex items-center gap-2">
            {stepIndex > 0 && (
              <button
                type="button"
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-[var(--border-hairline)] px-3 py-2 text-xs font-medium hover:bg-[var(--bg-subtle)]"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                <span>{lang === 'es' ? 'Anterior' : 'Back'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (isLast) {
                  setStepIndex(0);
                  onClose();
                } else {
                  setStepIndex((i) => i + 1);
                }
              }}
              className="fm-btn-gradient inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold"
            >
              <span>
                {isLast
                  ? lang === 'es'
                    ? 'Empezar ahora'
                    : 'Start using FinMentor'
                  : lang === 'es'
                    ? 'Siguiente'
                    : 'Next'}
              </span>
              {isLast ? (
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  ), document.body);
};
