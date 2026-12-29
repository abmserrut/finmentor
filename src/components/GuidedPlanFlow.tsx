import React, {useEffect, useMemo, useRef, useState} from 'react';
import {CheckCircle2, ChevronLeft, X} from 'lucide-react';
import type {AppState, LanguageCode, PayCycle} from '../types/finance';
import {
  GUIDED_BILL_FIELDS,
  GUIDED_PLAN_GOALS,
  buildGuidedBillsAnswer,
  buildGuidedPlanSummary,
  getGuidedGoalLabel,
  parseGuidedAmount,
  type GuidedBillField,
  type GuidedDebtAnswer,
  type GuidedPlanAnswers,
  type GuidedPlanGoal,
} from '../services/guidedPlanService';
import {PAY_CYCLE_LABELS} from '../services/i18nService';

type StepIndex = 0 | 1 | 2 | 3 | 4;

const GUIDED_COPY = {
  en: {
    starterHint: 'Or type your own question below.',
    stepOf: (step: number, total: number) => `Step ${step} of ${total}`,
    focus: 'Your goal',
    generalPlan: 'General plan',
    cancel: 'Cancel',
    back: 'Back',
    continue: 'Continue',
    incomeQuestion: 'How much do you take home each time you get paid, and how often are you paid?',
    incomeAmountLabel: (currency: string) => `Take-home pay each time you get paid (${currency})`,
    incomePlaceholder: 'For example, 680',
    payCycleLabel: 'How often do you get paid',
    incomeSkip: 'Not sure / Skip',
    billsQuestion: 'About how much do you spend each month on rent, food, utilities, and commute?',
    rentLabel: 'Rent',
    foodLabel: 'Food',
    utilitiesLabel: 'Utilities',
    commuteLabel: 'Commute',
    billsSkip: 'Skip for now',
    billsHint: 'Estimates are fine. Leave an item blank to keep it as not provided.',
    debtsQuestion: 'Do you have debt? Add the total balance and rough monthly minimum.',
    debtBalanceLabel: (currency: string) => `Total debt balance (${currency})`,
    debtMinLabel: (currency: string) => `Rough monthly minimum (${currency})`,
    noDebt: 'No debt',
    skip: 'Skip',
    debtNoneNote: 'No debt selected. Enter a balance if you want to change it.',
    debtSkippedNote: 'Debt skipped. You can leave it and continue.',
    savingsQuestion: 'How much do you have in savings right now?',
    savingsLabel: (currency: string) => `Current savings (${currency})`,
    savingsHint: 'Use 0 if you have no savings yet. Zero is a real answer.',
    savingsZero: 'I have $0',
    summaryTitle: 'Your simple plan',
    summaryNextStep: 'One next step',
    summaryNote: 'These are rough estimates based only on what you entered in this guide.',
    save: 'Save to My plan',
    savedTitle: 'Saved to My plan',
    savedBody: 'Only the fields you entered were updated. You can keep asking questions or open My plan.',
    openPlan: 'Open My plan',
    askQuestion: 'Ask a question instead',
    addAtLeastOneBill: 'Enter at least one bill or choose Skip for now.',
    enterValidAmount: 'Enter a valid amount of 0 or more.',
    debtNeedChoice: 'Enter a balance, choose No debt, or choose Skip.',
    invalidAmounts: 'Check the amounts and use numbers of 0 or more.',
    welcome: 'A few calm questions, one at a time. Skip anything you are not sure about.',
  },
  es: {
    starterHint: 'O escribe tu propia pregunta abajo.',
    stepOf: (step: number, total: number) => `Paso ${step} de ${total}`,
    focus: 'Tu meta',
    generalPlan: 'Plan general',
    cancel: 'Cancelar',
    back: 'Atrás',
    continue: 'Continuar',
    incomeQuestion: '¿Cuánto recibes neto cada vez que te pagan y cada cuánto te pagan?',
    incomeAmountLabel: (currency: string) => `Pago neto cada vez que te pagan (${currency})`,
    incomePlaceholder: 'Por ejemplo, 680',
    payCycleLabel: 'Cada cuánto te pagan',
    incomeSkip: 'No estoy seguro / Saltar',
    billsQuestion: '¿Aproximadamente cuánto gastas al mes en alquiler, comida, servicios y transporte?',
    rentLabel: 'Alquiler',
    foodLabel: 'Comida',
    utilitiesLabel: 'Servicios',
    commuteLabel: 'Transporte',
    billsSkip: 'Saltar por ahora',
    billsHint: 'Una estimación está bien. Deja un campo vacío para no indicarlo.',
    debtsQuestion: '¿Tienes deudas? Anota el saldo total y el pago mínimo aproximado al mes.',
    debtBalanceLabel: (currency: string) => `Saldo total de deudas (${currency})`,
    debtMinLabel: (currency: string) => `Pago mínimo aproximado (${currency})`,
    noDebt: 'Sin deudas',
    skip: 'Saltar',
    debtNoneNote: 'Sin deudas seleccionado. Escribe un saldo si quieres cambiarlo.',
    debtSkippedNote: 'Deudas omitidas por ahora. Puedes continuar.',
    savingsQuestion: '¿Cuánto tienes ahorrado ahora mismo?',
    savingsLabel: (currency: string) => `Ahorro actual (${currency})`,
    savingsHint: 'Usa 0 si aún no tienes ahorro. El cero es una respuesta real.',
    savingsZero: 'Tengo $0',
    summaryTitle: 'Tu plan sencillo',
    summaryNextStep: 'Un próximo paso',
    summaryNote: 'Son estimaciones aproximadas basadas solo en lo que escribiste en esta guía.',
    save: 'Guardar en Mi plan',
    savedTitle: 'Guardado en Mi plan',
    savedBody: 'Solo se actualizaron los campos que escribiste. Puedes seguir preguntando o abrir Mi plan.',
    openPlan: 'Abrir Mi plan',
    askQuestion: 'Prefiero escribir mi pregunta',
    addAtLeastOneBill: 'Escribe al menos un gasto o elige Saltar por ahora.',
    enterValidAmount: 'Escribe un monto válido de 0 o más.',
    debtNeedChoice: 'Escribe un saldo, elige Sin deudas o elige Saltar.',
    invalidAmounts: 'Revisa los montos y usa números de 0 o más.',
    welcome: 'Unas preguntas sencillas, una a la vez. Salta lo que no sepas.',
  },
} as const;

interface GuidedPlanStarterProps {
  lang: LanguageCode;
  onSelectGoal: (goal: GuidedPlanGoal) => void;
  onStartStepByStep: () => void;
}

export const GuidedPlanStarter: React.FC<GuidedPlanStarterProps> = ({
  lang,
  onSelectGoal,
  onStartStepByStep,
}) => {
  const copy = GUIDED_COPY[lang];

  return (
    <div className="min-w-0 space-y-3">
      <div className="grid min-w-0 gap-2 sm:grid-cols-2">
        {GUIDED_PLAN_GOALS.map((goal) => (
          <button
            key={goal.id}
            type="button"
            onClick={() => onSelectGoal(goal.id)}
            className="min-h-[44px] w-full min-w-0 break-words rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-left text-xs font-medium leading-snug text-[var(--text-primary)] transition-colors hover:border-[var(--accent-emerald)] hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
          >
            {goal.label[lang]}
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={onStartStepByStep}
        className="fm-btn-gradient inline-flex min-h-[44px] w-full min-w-0 items-center justify-center rounded-xl px-4 py-2.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
      >
        {lang === 'es' ? 'Armar mi plan paso a paso' : 'Build my plan step by step'}
      </button>
      <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
        {copy.starterHint}
      </p>
    </div>
  );
};

interface GuidedPlanFlowProps {
  state: AppState;
  initialGoal: GuidedPlanGoal | null;
  onSave: (answers: GuidedPlanAnswers) => void;
  onCancel: () => void;
  onSwitchToFreeForm: () => void;
  onOpenOverview: () => void;
}

const EMPTY_BILL_DRAFTS: Record<GuidedBillField, string> = {
  rent: '',
  food: '',
  utilities: '',
  commute: '',
};

export const GuidedPlanFlow: React.FC<GuidedPlanFlowProps> = ({
  state,
  initialGoal,
  onSave,
  onCancel,
  onSwitchToFreeForm,
  onOpenOverview,
}) => {
  const {profile} = state;
  const lang = profile.language;
  const copy = GUIDED_COPY[lang];
  const [step, setStep] = useState<StepIndex>(0);
  const [goal, setGoal] = useState<GuidedPlanGoal>(initialGoal ?? 'organize_budget');
  const [incomeStr, setIncomeStr] = useState('');
  const [payCycle, setPayCycle] = useState<PayCycle>(profile.payCycle);
  const [billDrafts, setBillDrafts] =
    useState<Record<GuidedBillField, string>>(EMPTY_BILL_DRAFTS);
  const [debtMode, setDebtMode] = useState<'none' | 'skip' | null>(null);
  const [debtBalanceStr, setDebtBalanceStr] = useState('');
  const [debtMinStr, setDebtMinStr] = useState('');
  const [savingsStr, setSavingsStr] = useState('');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const headingRef = useRef<HTMLHeadingElement | null>(null);

  useEffect(() => {
    setGoal(initialGoal ?? 'organize_budget');
  }, [initialGoal]);

  useEffect(() => {
    headingRef.current?.focus();
  }, [step]);

  const answers = useMemo<GuidedPlanAnswers>(() => {
    const incomeAmount = parseGuidedAmount(incomeStr);
    const income = incomeAmount === null
      ? null
      : {amountPerCycle: incomeAmount, payCycle};

    const billValues: Partial<Record<GuidedBillField, number | null>> = {};
    for (const field of GUIDED_BILL_FIELDS) {
      billValues[field] = parseGuidedAmount(billDrafts[field]);
    }
    const bills = buildGuidedBillsAnswer(billValues);

    let debts: GuidedDebtAnswer = null;
    if (debtMode === 'none') {
      debts = {kind: 'none'};
    } else if (debtMode !== 'skip') {
      const balance = parseGuidedAmount(debtBalanceStr);
      if (balance !== null && balance > 0) {
        debts = {
          kind: 'value',
          totalBalance: balance,
          monthlyMinimum: parseGuidedAmount(debtMinStr),
        };
      } else if (balance === 0) {
        debts = {kind: 'none'};
      }
    }

    return {
      goal,
      income,
      bills,
      debts,
      savings: parseGuidedAmount(savingsStr),
    };
  }, [billDrafts, debtBalanceStr, debtMinStr, debtMode, goal, incomeStr, payCycle, savingsStr]);

  const summary = useMemo(
    () => buildGuidedPlanSummary(answers, {lang, currency: profile.currency}),
    [answers, lang, profile.currency],
  );

  const goToStep = (next: StepIndex) => {
    setError('');
    setStep(next);
  };

  const handleContinue = () => {
    setError('');
    if (step === 0) {
      if (parseGuidedAmount(incomeStr) === null) {
        setError(copy.enterValidAmount);
        return;
      }
      goToStep(1);
      return;
    }
    if (step === 1) {
      let hasAny = false;
      for (const field of GUIDED_BILL_FIELDS) {
        const raw = billDrafts[field].trim();
        if (!raw) continue;
        if (parseGuidedAmount(raw) === null) {
          setError(copy.invalidAmounts);
          return;
        }
        hasAny = true;
      }
      if (!hasAny) {
        setError(copy.addAtLeastOneBill);
        return;
      }
      goToStep(2);
      return;
    }
    if (step === 2) {
      const balanceRaw = debtBalanceStr.trim();
      if (balanceRaw) {
        const balance = parseGuidedAmount(balanceRaw);
        if (balance === null) {
          setError(copy.invalidAmounts);
          return;
        }
        const minRaw = debtMinStr.trim();
        if (minRaw && parseGuidedAmount(minRaw) === null) {
          setError(copy.invalidAmounts);
          return;
        }
        setDebtMode(balance === 0 ? 'none' : null);
        goToStep(3);
        return;
      }
      if (debtMode === 'none' || debtMode === 'skip') {
        goToStep(3);
        return;
      }
      setError(copy.debtNeedChoice);
      return;
    }
    if (step === 3) {
      if (parseGuidedAmount(savingsStr) === null) {
        setError(copy.enterValidAmount);
        return;
      }
      goToStep(4);
    }
  };

  const handleSkip = () => {
    setError('');
    if (step === 0) {
      setIncomeStr('');
      goToStep(1);
      return;
    }
    if (step === 1) {
      setBillDrafts({...EMPTY_BILL_DRAFTS});
      goToStep(2);
      return;
    }
    if (step === 2) {
      setDebtMode('skip');
      setDebtBalanceStr('');
      setDebtMinStr('');
      goToStep(3);
      return;
    }
    if (step === 3) {
      setSavingsStr('');
      goToStep(4);
    }
  };

  const handleNoDebt = () => {
    setDebtMode('none');
    setDebtBalanceStr('');
    setDebtMinStr('');
    setError('');
    goToStep(3);
  };

  const handleZeroSavings = () => {
    setSavingsStr('0');
    setError('');
    goToStep(4);
  };

  const handleBack = () => {
    if (step === 0) return;
    setError('');
    setStep((step - 1) as StepIndex);
  };

  const handleSave = () => {
    if (saved) return;
    onSave(answers);
    setSaved(true);
    setError('');
  };

  const updateBill = (field: GuidedBillField, value: string) => {
    setBillDrafts((current) => ({...current, [field]: value}));
  };

  const stepHeading = (() => {
    if (step === 0) return copy.incomeQuestion;
    if (step === 1) return copy.billsQuestion;
    if (step === 2) return copy.debtsQuestion;
    if (step === 3) return copy.savingsQuestion;
    return copy.summaryTitle;
  })();

  const stepLabel = copy.stepOf(step + 1, 5);
  const inputClass =
    'mt-1 min-h-[44px] w-full min-w-0 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus-visible:outline-2 focus-visible:outline-[var(--accent-emerald)]';
  const labelClass = 'block min-w-0 text-xs font-medium text-[var(--text-secondary)]';
  const secondaryButton =
    'inline-flex min-h-[44px] min-w-0 items-center justify-center rounded-xl border border-[var(--border-control)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-emerald)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]';

  return (
    <section
      aria-label={lang === 'es' ? 'Plan guiado paso a paso' : 'Step by step guided plan'}
      className="min-w-0 space-y-4 py-1"
    >
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold tracking-[0.12em] text-[var(--accent-emerald)] uppercase">
            {stepLabel}
          </p>
          <p className="mt-0.5 break-words text-[11px] text-[var(--text-muted)]">
            {copy.focus}: {initialGoal ? getGuidedGoalLabel(goal, lang) : copy.generalPlan}
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex min-h-[36px] min-w-0 items-center gap-1 rounded-lg px-2 text-[11px] font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
          {copy.cancel}
        </button>
      </div>

      <div className="flex min-w-0 gap-1.5" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((index) => (
          <span
            key={index}
            className={`h-1.5 min-w-0 flex-1 rounded-full ${
              index <= step ? 'bg-[var(--accent-emerald)]' : 'bg-[var(--bg-subtle)]'
            }`}
          />
        ))}
      </div>

      <div className="min-w-0 space-y-4">
        <h2
          ref={headingRef}
          tabIndex={-1}
          className="break-words font-display text-base font-bold leading-snug text-[var(--text-primary)] focus:outline-none sm:text-lg"
        >
          {stepHeading}
        </h2>

        {step === 0 && (
          <>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              {copy.welcome}
            </p>
            <div className="grid min-w-0 gap-3 sm:grid-cols-2">
              <label className={labelClass} htmlFor="guided-income-amount">
                {copy.incomeAmountLabel(profile.currency)}
                <input
                  id="guided-income-amount"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  value={incomeStr}
                  onChange={(event) => setIncomeStr(event.target.value)}
                  placeholder={copy.incomePlaceholder}
                  className={inputClass}
                />
              </label>
              <label className={labelClass} htmlFor="guided-pay-cycle">
                {copy.payCycleLabel}
                <select
                  id="guided-pay-cycle"
                  value={payCycle}
                  onChange={(event) => setPayCycle(event.target.value as PayCycle)}
                  className={inputClass}
                >
                  {(Object.keys(PAY_CYCLE_LABELS) as PayCycle[]).map((cycle) => (
                    <option key={cycle} value={cycle}>
                      {PAY_CYCLE_LABELS[cycle][lang]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              {copy.billsHint}
            </p>
            <div className="grid min-w-0 gap-3 sm:grid-cols-2">
              {GUIDED_BILL_FIELDS.map((field) => {
                const labelMap: Record<GuidedBillField, string> = {
                  rent: copy.rentLabel,
                  food: copy.foodLabel,
                  utilities: copy.utilitiesLabel,
                  commute: copy.commuteLabel,
                };
                return (
                  <label key={field} className={labelClass} htmlFor={`guided-bill-${field}`}>
                    {labelMap[field]} ({profile.currency})
                    <input
                      id={`guided-bill-${field}`}
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="0.01"
                      value={billDrafts[field]}
                      onChange={(event) => updateBill(field, event.target.value)}
                      placeholder="0"
                      className={inputClass}
                    />
                  </label>
                );
              })}
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <div className="grid min-w-0 gap-3 sm:grid-cols-2">
              <label className={labelClass} htmlFor="guided-debt-balance">
                {copy.debtBalanceLabel(profile.currency)}
                <input
                  id="guided-debt-balance"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  value={debtBalanceStr}
                  onChange={(event) => {
                    setDebtMode(null);
                    setDebtBalanceStr(event.target.value);
                  }}
                  placeholder="0"
                  className={inputClass}
                />
              </label>
              <label className={labelClass} htmlFor="guided-debt-minimum">
                {copy.debtMinLabel(profile.currency)}
                <input
                  id="guided-debt-minimum"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  value={debtMinStr}
                  onChange={(event) => {
                    setDebtMode(null);
                    setDebtMinStr(event.target.value);
                  }}
                  placeholder="0"
                  className={inputClass}
                />
              </label>
            </div>
            {debtMode === 'none' && (
              <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
                {copy.debtNoneNote}
              </p>
            )}
            {debtMode === 'skip' && (
              <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
                {copy.debtSkippedNote}
              </p>
            )}
          </>
        )}

        {step === 3 && (
          <>
            <label className={labelClass} htmlFor="guided-savings">
              {copy.savingsLabel(profile.currency)}
              <input
                id="guided-savings"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                value={savingsStr}
                onChange={(event) => setSavingsStr(event.target.value)}
                placeholder="0"
                className={inputClass}
              />
            </label>
            <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
              {copy.savingsHint}
            </p>
          </>
        )}

        {step === 4 && (
          <div className="min-w-0 space-y-4">
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
              <p className="text-sm font-semibold leading-relaxed text-[var(--text-primary)]">
                {summary.takeaway}
              </p>
              {summary.debtNote && (
                <p className="mt-1.5 text-[11px] leading-relaxed text-[var(--text-muted)]">
                  {summary.debtNote}
                </p>
              )}
              <dl className="mt-3 space-y-2 border-t border-[var(--border-hairline)] pt-3">
                {summary.lines.map((line) => (
                  <div
                    key={line.id}
                    className="flex min-w-0 flex-col gap-0.5 sm:flex-row sm:justify-between sm:gap-3"
                  >
                    <dt className="text-[11px] font-medium text-[var(--text-secondary)]">
                      {line.label}
                    </dt>
                    <dd
                      className={`break-words text-xs font-semibold sm:text-right ${
                        line.provided
                          ? 'text-[var(--text-primary)]'
                          : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {line.value}
                    </dd>
                  </div>
                ))}
              </dl>
              {answers.bills !== null && (
                <div className="mt-3 border-t border-[var(--border-hairline)] pt-3">
                  <p className="text-[10px] font-semibold tracking-wide text-[var(--text-muted)] uppercase">
                    {lang === 'es' ? 'Detalle de gastos esenciales' : 'Essential bill details'}
                  </p>
                  <dl className="mt-2 grid min-w-0 grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {summary.billsBreakdown.map((item) => (
                      <div key={item.id} className="flex min-w-0 justify-between gap-2">
                        <dt className="text-[11px] text-[var(--text-secondary)]">{item.label}</dt>
                        <dd
                          className={`text-[11px] font-medium ${
                            item.provided
                              ? 'text-[var(--text-primary)]'
                              : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {item.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-[var(--accent-emerald)]/30 bg-[var(--accent-emerald-soft)] p-3.5">
              <p className="text-[10px] font-semibold tracking-wide text-[var(--accent-positive)] uppercase">
                {copy.summaryNextStep}
              </p>
              <p className="mt-1 break-words text-xs font-medium leading-relaxed text-[var(--text-primary)]">
                {summary.nextStep}
              </p>
            </div>
            <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
              {copy.summaryNote}
            </p>
          </div>
        )}

        {error && (
          <p role="alert" className="text-[11px] font-medium text-[var(--accent-terracotta)]">
            {error}
          </p>
        )}

        {saved && step === 4 ? (
          <div className="min-w-0 space-y-3 rounded-xl border border-[var(--accent-emerald)]/40 bg-[var(--bg-canvas)] p-3.5">
            <div className="flex items-start gap-2">
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-positive)]"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  {copy.savedTitle}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                  {copy.savedBody}
                </p>
              </div>
            </div>
            <div className="flex min-w-0 flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={onOpenOverview}
                className="fm-btn-gradient inline-flex min-h-[44px] min-w-0 flex-1 items-center justify-center rounded-xl px-4 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
              >
                {copy.openPlan}
              </button>
              <button
                type="button"
                onClick={onSwitchToFreeForm}
                className={`${secondaryButton} flex-1`}
              >
                {copy.askQuestion}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {step > 0 && (
              <button type="button" onClick={handleBack} className={secondaryButton}>
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                {copy.back}
              </button>
            )}

            {step === 0 && (
              <button type="button" onClick={handleSkip} className={secondaryButton}>
                {copy.incomeSkip}
              </button>
            )}
            {step === 1 && (
              <button type="button" onClick={handleSkip} className={secondaryButton}>
                {copy.billsSkip}
              </button>
            )}
            {step === 2 && (
              <>
                <button type="button" onClick={handleNoDebt} className={secondaryButton}>
                  {copy.noDebt}
                </button>
                <button type="button" onClick={handleSkip} className={secondaryButton}>
                  {copy.skip}
                </button>
              </>
            )}
            {step === 3 && (
              <>
                <button type="button" onClick={handleZeroSavings} className={secondaryButton}>
                  {copy.savingsZero}
                </button>
                <button type="button" onClick={handleSkip} className={secondaryButton}>
                  {copy.skip}
                </button>
              </>
            )}

            {step < 4 ? (
              <button
                type="button"
                onClick={handleContinue}
                className="fm-btn-gradient inline-flex min-h-[44px] min-w-0 flex-1 items-center justify-center rounded-xl px-4 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)] sm:flex-none"
              >
                {copy.continue}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSave}
                disabled={saved}
                className="fm-btn-gradient inline-flex min-h-[44px] min-w-0 flex-1 items-center justify-center rounded-xl px-4 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)] disabled:opacity-60"
              >
                {copy.save}
              </button>
            )}
          </div>
        )}

        {!saved && (
          <button
            type="button"
            onClick={onSwitchToFreeForm}
            className="min-h-[32px] text-left text-[11px] font-semibold text-[var(--accent-emerald)] underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
          >
            {copy.askQuestion}
          </button>
        )}
      </div>
    </section>
  );
};
