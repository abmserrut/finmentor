import React, {useEffect, useRef, useState} from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Bus,
  Calculator,
  CheckSquare,
  HeartPulse,
  MessageSquareText,
  Plus,
  ShieldAlert,
  Square,
  Target,
  Trash2,
  Wallet,
} from 'lucide-react';
import type {
  AppState,
  GigInputs,
  PayCycle,
  ProfileMode,
  SavingsGoal,
  TransactionCategory,
  WorkspaceTab,
} from '../types/finance';
import {
  computeEnvelopeAlerts,
  computeBudgetSummary,
  computeGigNetEarnings,
  computeInvestmentLadder,
  computeSavingsGoalProgress,
  getDefaultBudgetPeriod,
} from '../services/financeService';
import {formatLocalizedDate, getDateLocale} from '../services/dateService';
import {
  CATEGORY_LABELS,
  PAY_CYCLE_LABELS,
  PROFILE_MODE_LABELS,
  formatCurrency,
  getProfileDisplayName,
  getRoleDisplayLabel,
} from '../services/i18nService';
import {
  getCountryPayrollPreset,
  getEffectiveAnnualPayments,
  getProfileCountryCode,
} from '../services/payrollService';
import {LAUNCHPAD_MICRO_MISSIONS} from '../services/connectorRegistry';

import {TutorCompassIcon} from './BrandLogo';

const AmbientSparkles: React.FC<{className?: string}> = ({className = ''}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [shouldAnimate, setShouldAnimate] = useState(false);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return undefined;

    let isInView = false;
    const updateVisibility = () => {
      setShouldAnimate(isInView && document.visibilityState === 'visible');
    };
    const observer = typeof IntersectionObserver === 'undefined'
      ? null
      : new IntersectionObserver(([entry]) => {
          isInView = Boolean(entry?.isIntersecting);
          updateVisibility();
        }, {threshold: 0.1});

    if (observer) observer.observe(svg);
    else {
      isInView = true;
      updateVisibility();
    }

    document.addEventListener('visibilitychange', updateVisibility);
    return () => {
      observer?.disconnect();
      document.removeEventListener('visibilitychange', updateVisibility);
    };
  }, []);

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={`fm-dynamic-sparkles shrink-0 ${shouldAnimate ? 'fm-dynamic-sparkles-active' : ''} ${className}`}
    >
      <path
        d="M12 1.5 14.2 9.8 22.5 12l-8.3 2.2L12 22.5l-2.2-8.3L1.5 12l8.3-2.2L12 1.5Z"
        className="fm-dynamic-sparkle-a"
      />
      <path
        d="m19 1 .8 3.2L23 5l-3.2.8L19 9l-.8-3.2L15 5l3.2-.8L19 1Z"
        className="fm-dynamic-sparkle-b"
      />
    </svg>
  );
};

interface OverviewViewProps {
  state: AppState;
  onUpdateProfile: (patch: Partial<AppState['profile']>) => void;
  onUpdateGigInputs: (patch: Partial<GigInputs>) => void;
  onToggleLaunchpadMission: (id: string) => void;
  onOpenQuickLog: () => void;
  onOpenPayroll: () => void;
  onOpenTutor: () => void;
  onOpenTour: () => void;
  onNavigate: (tab: WorkspaceTab) => void;
  onUpsertEnvelope: (category: TransactionCategory, monthlyLimit: number) => void;
  onRemoveEnvelope: (category: TransactionCategory) => void;
  onAddSavingsGoal: (goal: SavingsGoal) => void;
  onUpdateSavingsGoalAmount: (id: string, currentAmount: number) => void;
  onDeleteSavingsGoal: (id: string) => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  state,
  onUpdateProfile,
  onUpdateGigInputs,
  onToggleLaunchpadMission,
  onOpenQuickLog,
  onOpenPayroll,
  onOpenTutor,
  onOpenTour,
  onNavigate,
  onUpsertEnvelope,
  onRemoveEnvelope,
  onAddSavingsGoal,
  onUpdateSavingsGoalAmount,
  onDeleteSavingsGoal,
}) => {
  const {profile, transactions, debts, subscriptions, completedMicroMissions} = state;
  const lang = profile.language;
  const curr = profile.currency;
  const categories = Object.keys(CATEGORY_LABELS) as TransactionCategory[];
  const activePeriod = getDefaultBudgetPeriod(transactions);
  const [envelopeCategory, setEnvelopeCategory] = useState<TransactionCategory>(
    state.envelopes?.[0]?.category ?? 'housing_utilities',
  );
  const [envelopeLimit, setEnvelopeLimit] = useState(() => {
    const initialEnvelope = state.envelopes?.[0];
    return initialEnvelope ? String(initialEnvelope.monthlyLimit) : '';
  });
  const [goalTitle, setGoalTitle] = useState('');
  const [showGoalForm, setShowGoalForm] = useState(false);
  const [goalTarget, setGoalTarget] = useState('');
  const [goalDeadline, setGoalDeadline] = useState('');
  const [goalAmountDrafts, setGoalAmountDrafts] = useState<Record<string, string>>({});
  const displayName = getProfileDisplayName(profile, lang);
  const displayRole = getRoleDisplayLabel(profile, lang);
  const summary = computeBudgetSummary(
    profile,
    transactions,
    subscriptions,
    activePeriod,
  );
  const leakAndSubscriptionTotal = Math.max(
    0,
    Math.round((summary.microLeaks + summary.activeSubscriptionsMonthly + Number.EPSILON) * 100) / 100,
  );
  const leakAndSubscriptionClear = leakAndSubscriptionTotal === 0;
  const leakAndSubscriptionNeedsAlert =
    !leakAndSubscriptionClear &&
    (summary.monthlyIncome <= 0 || leakAndSubscriptionTotal >= summary.monthlyIncome * 0.12);
  const netAvailableHasNoIncome = summary.netMonthlyCashflow === 0 && summary.monthlyIncome <= 0;
  const envelopeAlerts = computeEnvelopeAlerts(transactions, state.envelopes ?? [], activePeriod);
  const gigNet = computeGigNetEarnings(profile.gigInputs);
  const ladder = computeInvestmentLadder(profile, debts, summary.essentialsTotal);
  const activeCountryPreset = getCountryPayrollPreset(
    profile.payroll?.countryCode ?? getProfileCountryCode(profile),
  );
  const payrollAnnualCount = profile.payroll
    ? getEffectiveAnnualPayments(profile.payroll)
    : activeCountryPreset.defaultAnnualPayments;

  const modes = Object.keys(PROFILE_MODE_LABELS) as ProfileMode[];
  const cycles = Object.keys(PAY_CYCLE_LABELS) as PayCycle[];

  const handleSaveEnvelope = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const monthlyLimit = Number(envelopeLimit);
    if (!Number.isFinite(monthlyLimit) || monthlyLimit < 0) return;
    onUpsertEnvelope(envelopeCategory, monthlyLimit);
    setEnvelopeLimit('');
  };

  const handleAddGoal = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const targetAmount = Number(goalTarget);
    if (!goalTitle.trim() || !Number.isFinite(targetAmount) || targetAmount <= 0) return;
    onAddSavingsGoal({
      id: crypto.randomUUID(),
      title: goalTitle.trim(),
      targetAmount,
      currentAmount: 0,
      ...(goalDeadline ? {deadline: goalDeadline} : {}),
    });
    setGoalTitle('');
    setShowGoalForm(false);
    setGoalTarget('');
    setGoalDeadline('');
  };

  return (
    <div className="space-y-6">
      {/* Adaptive Mode & Cycle Bar */}
      <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs font-medium text-[var(--text-muted)]">
              {displayName} · {displayRole}
            </p>
            <h1 className="mt-0.5 font-display text-2xl font-bold tracking-tight">
              {profile.mode === 'launchpad'
                ? lang === 'es'
                  ? 'Sin ingresos / Reimpulso: tus semanas de respaldo'
                  : 'Fresh Start mode: weeks your savings cover'
                : lang === 'es'
                  ? 'Resumen de tu dinero y bienestar'
                  : 'Your income & monthly spending plan'}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div>
              <label htmlFor="mode-select" className="sr-only">
                {lang === 'es' ? 'Tipo de perfil' : 'Profile mode'}
              </label>
              <select
                id="mode-select"
                value={profile.mode}
                onChange={(e) => onUpdateProfile({mode: e.target.value as ProfileMode})}
                className="min-h-[40px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium"
              >
                {modes.map((m) => (
                  <option key={m} value={m}>
                    {PROFILE_MODE_LABELS[m][lang].title}
                  </option>
                ))}
              </select>
            </div>

            {profile.mode !== 'launchpad' && (
              <div>
                <label htmlFor="cycle-select" className="sr-only">
                  {lang === 'es' ? 'Frecuencia de pago' : 'Pay cycle'}
                </label>
                <select
                  id="cycle-select"
                  value={profile.payCycle}
                  onChange={(e) => onUpdateProfile({payCycle: e.target.value as PayCycle})}
                  className="min-h-[40px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium"
                >
                  {cycles.map((c) => (
                    <option key={c} value={c}>
                      {PAY_CYCLE_LABELS[c][lang]}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              type="button"
              onClick={onOpenQuickLog}
              className="fm-btn-secondary inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5 text-[var(--accent-emerald)]" aria-hidden="true" />
              <span>{lang === 'es' ? 'Registrar en 2 toques' : '2-tap quick log'}</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('hub')}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-[var(--text-secondary)] underline decoration-[var(--border-control)] underline-offset-4 transition-colors hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
            >
              <Target className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lang === 'es' ? 'Retos' : 'Challenges'}</span>
            </button>
          </div>
        </div>
        {!profile.tourCompleted && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3 text-xs">
            <span className="text-[var(--text-secondary)]">
              {lang === 'es'
                ? '¿Primera vez aquí? Conoce cómo funciona FinMentor en 4 pasos rápidos.'
                : 'First time here? See how FinMentor works in 4 quick steps.'}
            </span>
            <button
              type="button"
              onClick={onOpenTour}
              className="font-semibold text-[var(--accent-emerald)] hover:underline"
            >
              {lang === 'es' ? 'Ver guía de 60 segundos' : 'Start 60-second tour'}
            </button>
          </div>
        )}
      </section>

      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <section className="min-w-0 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-display text-base font-semibold">
                {lang === 'es' ? 'Límites por categoría' : 'Category budgets'}
              </h2>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                {lang === 'es'
                  ? `Gastos del periodo ${activePeriod}`
                  : `Spending for ${activePeriod}`}
              </p>
            </div>
            <Wallet className="h-5 w-5 shrink-0 text-[var(--accent-emerald)]" aria-hidden="true" />
          </div>

          <form onSubmit={handleSaveEnvelope} className="mt-4 grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)_auto]">
            <div className="min-w-0">
              <label htmlFor="envelope-category" className="sr-only">
                {lang === 'es' ? 'Categoría' : 'Category'}
              </label>
              <select
                id="envelope-category"
                value={envelopeCategory}
                onChange={(event) => {
                  const category = event.target.value as TransactionCategory;
                  setEnvelopeCategory(category);
                  const existing = state.envelopes?.find((envelope) => envelope.category === category);
                  setEnvelopeLimit(existing ? String(existing.monthlyLimit) : '');
                }}
                className="min-h-[42px] w-full min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-xs"
              >
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {CATEGORY_LABELS[category][lang]}
                  </option>
                ))}
              </select>
            </div>
            <div className="min-w-0">
              <label htmlFor="envelope-limit" className="sr-only">
                {lang === 'es' ? 'Límite mensual' : 'Monthly limit'}
              </label>
              <input
                id="envelope-limit"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                required
                value={envelopeLimit}
                onChange={(event) => setEnvelopeLimit(event.target.value)}
                placeholder={lang === 'es' ? 'Límite mensual' : 'Monthly limit'}
                className="min-h-[42px] w-full min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 font-mono text-xs tabular-nums"
              />
            </div>
            <button
              type="submit"
              className="fm-btn-gradient inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              {lang === 'es' ? 'Guardar' : 'Save'}
            </button>
          </form>

          <div className="mt-4 space-y-3">
            {envelopeAlerts.length === 0 ? (
              <p className="rounded-lg bg-[var(--bg-canvas)] p-3 text-xs text-[var(--text-muted)]">
                {lang === 'es'
                  ? 'Aún no tienes límites. Elige una categoría y define su monto mensual.'
                  : 'No limits yet. Choose a category and set its monthly amount.'}
              </p>
            ) : (
              envelopeAlerts.map((envelope) => (
                <div key={envelope.category} className="min-w-0 rounded-lg bg-[var(--bg-canvas)] p-3">
                  <div className="flex min-w-0 items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="break-words text-xs font-semibold">
                        {CATEGORY_LABELS[envelope.category][lang]}
                      </p>
                      <p className="mt-1 break-words font-mono text-[11px] tabular-nums text-[var(--text-secondary)]">
                        {formatCurrency(envelope.spent, curr)} / {formatCurrency(envelope.monthlyLimit, curr)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {envelope.alertLevel !== 'ok' && (
                        <span
                          className={`rounded-full px-2 py-1 text-[10px] font-bold ${
                            envelope.alertLevel === 'exceeded_100'
                              ? 'bg-[var(--accent-terracotta)] text-white'
                              : 'bg-[var(--accent-ochre)] text-[var(--text-primary)]'
                          }`}
                        >
                          {envelope.alertLevel === 'exceeded_100'
                            ? lang === 'es'
                              ? 'Superado'
                              : 'Exceeded'
                            : lang === 'es'
                              ? 'Aviso 80%'
                              : '80% warning'}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => onRemoveEnvelope(envelope.category)}
                        aria-label={
                          lang === 'es'
                            ? `Eliminar límite de ${CATEGORY_LABELS[envelope.category].es}`
                            : `Remove ${CATEGORY_LABELS[envelope.category].en} limit`
                        }
                        className="inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--accent-terracotta-soft)] hover:text-[var(--accent-terracotta)]"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  <progress
                    className={`fm-meter mt-2 h-2 w-full ${envelope.alertLevel==="exceeded_100"?"text-[var(--fm-deuda)]":envelope.alertLevel==="warning_80"?"text-[var(--fm-cautela)]":"text-[var(--fm-positivo)]"}`}
                    value={Math.min(100, envelope.pctUsed)}
                    max={100}
                    aria-label={
                      lang === 'es'
                        ? `Uso del límite: ${envelope.pctUsed}%`
                        : `Limit used: ${envelope.pctUsed}%`
                    }
                  />
                </div>
              ))
            )}
          </div>
        </section>

        <section className="min-w-0 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-display text-base font-semibold">
                {lang === 'es' ? 'Metas de ahorro' : 'Savings goals'}
              </h2>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                {lang === 'es'
                  ? 'Define una meta y actualiza cuánto llevas ahorrado.'
                  : 'Set a target and update how much you have saved.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowGoalForm((open) => !open)}
              aria-expanded={showGoalForm}
              className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-xl border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--accent-emerald)]"
            >
              {showGoalForm ? (
                <span>{lang === 'es' ? 'Cerrar' : 'Close'}</span>
              ) : (
                <>
                  <Plus className="h-3.5 w-3.5 text-[var(--accent-emerald)]" aria-hidden="true" />
                  <span>{lang === 'es' ? 'Nueva meta' : 'New goal'}</span>
                </>
              )}
            </button>
          </div>

          {showGoalForm && (
          <form onSubmit={handleAddGoal} className="mt-4 grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="min-w-0 sm:col-span-2">
              <label htmlFor="savings-goal-title" className="sr-only">
                {lang === 'es' ? 'Nombre de la meta' : 'Goal title'}
              </label>
              <input
                id="savings-goal-title"
                type="text"
                required
                maxLength={120}
                value={goalTitle}
                onChange={(event) => setGoalTitle(event.target.value)}
                placeholder={lang === 'es' ? 'Nombre de la meta' : 'Goal title'}
                className="min-h-[42px] w-full min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs"
              />
            </div>
            <div className="min-w-0">
              <label htmlFor="savings-goal-target" className="mb-1 block text-[11px] font-medium text-[var(--text-secondary)]">
                {lang === 'es' ? 'Monto objetivo' : 'Target amount'}
              </label>
              <input
                id="savings-goal-target"
                type="number"
                inputMode="decimal"
                min="0.01"
                step="0.01"
                required
                value={goalTarget}
                onChange={(event) => setGoalTarget(event.target.value)}
                placeholder={lang === 'es' ? 'Monto objetivo' : 'Target amount'}
                className="min-h-[42px] w-full min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 font-mono text-xs tabular-nums"
              />
            </div>
            <div className="min-w-0">
              <label
                htmlFor="savings-goal-deadline"
                className="mb-1 block text-[11px] font-medium text-[var(--text-secondary)]"
              >
                {lang === 'es' ? 'Fecha objetivo (opcional)' : 'Target date (optional)'}
              </label>
              <input
                id="savings-goal-deadline"
                type="date"
                lang={getDateLocale(profile.region, lang)}
                value={goalDeadline}
                onChange={(event) => setGoalDeadline(event.target.value)}
                className="min-h-[42px] w-full min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-xs"
              />
              {goalDeadline && (
                <p className="mt-1 break-words text-[11px] text-[var(--text-muted)]">
                  {lang === 'es' ? 'Fecha seleccionada:' : 'Selected date:'}{' '}
                  {formatLocalizedDate(goalDeadline, profile.region, lang)}
                </p>
              )}
            </div>
            <button
              type="submit"
              className="fm-btn-gradient inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold sm:col-span-2"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              {lang === 'es' ? 'Crear meta' : 'Create goal'}
            </button>
          </form>
          )}

          <div className="mt-4 space-y-3">
            {(state.savingsGoals ?? []).length === 0 ? (
              <p className="rounded-lg bg-[var(--bg-canvas)] p-3 text-xs text-[var(--text-muted)]">
                {lang === 'es' ? 'Tus metas aparecerán aquí.' : 'Your goals will appear here.'}
              </p>
            ) : (
              (state.savingsGoals ?? []).map((goal) => {
                const progress = computeSavingsGoalProgress(goal);
                return (
                  <div key={goal.id} className="min-w-0 rounded-lg bg-[var(--bg-canvas)] p-3">
                    <div className="flex min-w-0 items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="break-words text-xs font-semibold">{goal.title}</p>
                        <p className="mt-1 break-words text-[11px] text-[var(--text-secondary)]">
                          {formatCurrency(goal.currentAmount, curr)} / {formatCurrency(goal.targetAmount, curr)}
                          {goal.deadline
                            ? ` · ${lang === 'es' ? 'Fecha' : 'Due'} ${formatLocalizedDate(goal.deadline, profile.region, lang)}`
                            : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteSavingsGoal(goal.id)}
                        aria-label={
                          lang === 'es' ? `Eliminar meta ${goal.title}` : `Delete ${goal.title} goal`
                        }
                        className="inline-flex min-h-[34px] min-w-[34px] shrink-0 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--accent-terracotta-soft)] hover:text-[var(--accent-terracotta)]"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                    <progress
                      className={`fm-meter mt-2 h-2 w-full ${progress.completed?"text-[var(--fm-positivo)]":progress.pctComplete>=50?"text-[var(--fm-accion)]":"text-[var(--fm-cautela)]"}`}
                      value={progress.pctComplete}
                      max={100}
                      aria-label={
                        lang === 'es'
                          ? `Progreso de la meta: ${progress.pctComplete}%`
                          : `Goal progress: ${progress.pctComplete}%`
                      }
                    />
                    <div className="mt-2 flex min-w-0 flex-wrap items-end gap-2">
                      <div className="min-w-[120px] flex-1">
                        <label htmlFor={`goal-current-${goal.id}`} className="sr-only">
                          {lang === 'es' ? 'Monto ahorrado' : 'Saved amount'}
                        </label>
                        <input
                          id={`goal-current-${goal.id}`}
                          type="number"
                          inputMode="decimal"
                          min="0"
                          step="0.01"
                          value={goalAmountDrafts[goal.id] ?? String(goal.currentAmount)}
                          onChange={(event) =>
                            setGoalAmountDrafts((drafts) => ({
                              ...drafts,
                              [goal.id]: event.target.value,
                            }))
                          }
                          className="min-h-[38px] w-full min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 font-mono text-xs tabular-nums"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const currentAmount = Number(
                            goalAmountDrafts[goal.id] ?? String(goal.currentAmount),
                          );
                          if (Number.isFinite(currentAmount) && currentAmount >= 0) {
                            onUpdateSavingsGoalAmount(goal.id, currentAmount);
                          }
                        }}
                        className="fm-btn-secondary min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold"
                      >
                        {lang === 'es' ? 'Actualizar' : 'Update'}
                      </button>
                    </div>
                    <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                      {progress.completed
                        ? lang === 'es'
                          ? 'Meta completada'
                          : 'Goal completed'
                        : lang === 'es'
                          ? `Faltan ${formatCurrency(progress.remaining, curr)}`
                          : `${formatCurrency(progress.remaining, curr)} remaining`}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* ZERO-INCOME / FRESH START MODE VIEW */}
      {profile.mode === 'launchpad' ? (
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
              <p className="text-xs font-medium text-[var(--text-muted)]">
                {lang === 'es' ? 'Semanas que cubre tu ahorro' : 'Weeks your savings cover'}
              </p>
              {summary.survivalRunwayWeeks === null ? (
                <p className="mt-2 text-lg font-semibold text-[var(--text-secondary)]">
                  {lang === 'es' ? 'Faltan gastos esenciales' : 'Need essential expenses'}
                </p>
              ) : (
                <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-[var(--accent-emerald)]">
                  {summary.survivalRunwayWeeks.toFixed(1)}{' '}
                  <span className="text-base font-medium text-[var(--text-secondary)]">
                    {lang === 'es' ? 'semanas' : 'weeks'}
                  </span>
                </p>
              )}
              <p className="mt-2 text-xs text-[var(--text-secondary)]">
                {lang === 'es'
                  ? `Efectivo disponible: ${formatCurrency(profile.liquidSavings, curr)} · Esenciales al mes: ${formatCurrency(summary.essentialsTotal, curr)}`
                  : `Available cash: ${formatCurrency(profile.liquidSavings, curr)} · Essentials/mo: ${formatCurrency(summary.essentialsTotal, curr)}`}
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
              <p className="text-xs font-medium text-[var(--text-muted)]">
                {lang === 'es' ? 'Prioridad en gastos básicos' : 'Essential-first priorities'}
              </p>
              <div className="mt-3 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-[var(--text-secondary)]">
                    {lang === 'es' ? 'Vivienda y servicios' : 'Housing & utilities'}
                  </span>
                  <span className="font-mono font-semibold tabular-nums">
                    {formatCurrency(summary.housingUtilities, curr)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--text-secondary)]">
                    {lang === 'es' ? 'Canasta básica' : 'Core groceries'}
                  </span>
                  <span className="font-mono font-semibold tabular-nums">
                    {formatCurrency(summary.groceries, curr)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--text-secondary)]">
                    {lang === 'es' ? 'Transporte para entrevistas' : 'Interview transit'}
                  </span>
                  <span className="font-mono font-semibold tabular-nums">
                    {formatCurrency(summary.essentialCommute, curr)}
                  </span>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--accent-terracotta)]/40 bg-[var(--accent-terracotta-soft)] p-5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent-terracotta)]">
                <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {lang === 'es' ? 'Alerta contra préstamos abusivos' : 'Predatory debt shield'}
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[var(--text-primary)]">
                {lang === 'es'
                  ? 'Evita préstamos rápidos "gota a gota", adelantos con 15% a 30% mensual o supuestos cursos que cobran por adelantado. Revisa primero las becas y bolsas de empleo gratuitas.'
                  : 'Avoid triple-digit payday cash advances, informal loan sharks, and "pay-to-work" offers. Check free public and nonprofit programs first.'}
              </p>
              <button
                type="button"
                onClick={() => onNavigate('hub')}
                className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-terracotta)] hover:underline"
              >
                <span>{lang === 'es' ? 'Ver cursos y empleos gratuitos' : 'Open free upskilling & jobs'}</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Adjust Buffer & Missions */}
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 lg:col-span-8">
              <h2 className="font-display text-lg font-semibold">
                {lang === 'es'
                  ? 'Pasos diarios: de $0 a tu primer ingreso'
                  : 'Daily steps: from $0 to first income'}
              </h2>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                {lang === 'es'
                  ? 'Acciones prácticas que no requieren capital para estirar tu dinero y generar ingresos.'
                  : 'Zero-capital daily actions to stretch your savings and bring in first cashflow.'}
              </p>

              <div className="mt-4 divide-y divide-[var(--border-hairline)]">
                {LAUNCHPAD_MICRO_MISSIONS.map((m) => {
                  const done = completedMicroMissions.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onToggleLaunchpadMission(m.id)}
                      className="flex w-full items-start gap-3 py-3.5 text-left transition-colors hover:bg-[var(--bg-canvas)]/60"
                    >
                      {done ? (
                        <CheckSquare
                          className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-emerald)]"
                          aria-hidden="true"
                        />
                      ) : (
                        <Square
                          className="mt-0.5 h-5 w-5 shrink-0 text-[var(--text-muted)]"
                          aria-hidden="true"
                        />
                      )}
                      <div>
                        <p
                          className={`text-sm font-semibold ${
                            done ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-primary)]'
                          }`}
                        >
                          {m.title[lang]}
                        </p>
                        <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{m.action[lang]}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 lg:col-span-4">
              <h2 className="font-display text-base font-semibold">
                {lang === 'es' ? 'Ajustar efectivo disponible' : 'Adjust available cash'}
              </h2>
              <label
                htmlFor="launchpad-buffer"
                className="mt-3 block text-xs text-[var(--text-secondary)]"
              >
                {lang === 'es'
                  ? `Dinero disponible hoy (${curr})`
                  : `Available cash today (${curr})`}
              </label>
              <input
                id="launchpad-buffer"
                type="number"
                inputMode="decimal"
                min="0"
                step="10"
                value={profile.liquidSavings}
                onChange={(e) =>
                  onUpdateProfile({liquidSavings: Math.max(0, Number(e.target.value) || 0)})
                }
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 font-mono text-sm tabular-nums"
              />
              <button
                type="button"
                onClick={() => onNavigate('teacher')}
                className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-semibold hover:border-[var(--accent-emerald)]"
              >
                <MessageSquareText className="h-4 w-4 text-[var(--accent-emerald)]" aria-hidden="true" />
                <span>
                  {lang === 'es' ? 'Preguntar al tutor gratis' : 'Ask the tutor for free'}
                </span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* STANDARD MODES VIEW */
        <div className="space-y-6">
          {/* Priority Lead Card: Salario neto disponible (Bruto − Deducciones) + Tutor */}
          <section className="fm-card-hero rounded-2xl border border-[var(--border-hairline)] p-5 shadow-sm sm:p-6">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs leading-4 font-medium text-[var(--text-secondary)]">
                  <span>
                    {lang === 'es' ? 'Salario neto disponible' : 'Available net pay'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {profile.payroll
                      ? lang === 'es'
                        ? 'Bruto − Deducciones'
                        : 'Gross − Deductions'
                      : PAY_CYCLE_LABELS[profile.payCycle][lang]}
                  </span>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                      summary.netMonthlyCashflow > 0
                        ? 'bg-[var(--accent-emerald-soft)] text-[var(--accent-positive)]'
                        : summary.netMonthlyCashflow < 0
                          ? 'bg-[var(--accent-terracotta-soft)] text-[var(--accent-terracotta)]'
                          : 'bg-[var(--bg-canvas)] text-[var(--text-muted)]'
                    }`}
                  >
                    {summary.netMonthlyCashflow > 0
                      ? lang === 'es' ? 'Saldo positivo' : 'Positive balance'
                      : summary.netMonthlyCashflow < 0
                        ? lang === 'es' ? 'Atención: saldo negativo' : 'Alert: negative cashflow'
                        : netAvailableHasNoIncome
                          ? lang === 'es' ? 'Sin configurar' : 'Not set'
                          : lang === 'es' ? 'Saldo neutro' : 'Neutral'}
                  </span>
                </div>

                <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <p className="font-mono text-[32px] font-bold leading-[38px] tabular-nums text-[var(--text-primary)] sm:text-[36px] sm:leading-[40px]">
                    {formatCurrency(
                      profile.payroll ? profile.payroll.netPerCycle : profile.incomePerCycle,
                      curr,
                    )}
                  </p>
                  <span className="text-xs font-medium text-[var(--text-secondary)]">
                    / {PAY_CYCLE_LABELS[profile.payCycle][lang].toLowerCase()}
                  </span>
                </div>

                {profile.payroll && (
                  <p className="mt-2 font-mono text-xs tabular-nums text-[var(--text-secondary)]">
                    {lang === 'es' ? 'Bruto' : 'Gross'}{' '}
                    {formatCurrency(profile.payroll.grossPerCycle, curr)} −{' '}
                    <span className="text-[var(--accent-terracotta)]">
                      {lang === 'es' ? 'Deducciones' : 'Deductions'}{' '}
                      {formatCurrency(
                        Math.max(0, profile.payroll.grossPerCycle - profile.payroll.netPerCycle),
                        curr,
                      )}
                    </span>
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={onOpenPayroll}
                  className="fm-btn-gradient inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold whitespace-nowrap"
                >
                  <Calculator className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {profile.payroll
                      ? lang === 'es'
                        ? 'Editar salario y deducciones'
                        : 'Edit salary & deductions'
                      : lang === 'es'
                        ? 'Configurar salario'
                        : 'Set up salary'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onOpenTutor}
                  className="fm-btn-secondary inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold whitespace-nowrap"
                >
                  <TutorCompassIcon size={18} />
                  <span>{lang === 'es' ? 'Consultar al Tutor' : 'Ask Tutor'}</span>
                </button>
              </div>
            </div>
          </section>

          {/* 4-Column KPI Strip (equal-height airy cards with semantic text + color) */}
          <div className="grid items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex h-full flex-col justify-between rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6">
              <div>
                <p className="min-h-[20px] text-xs leading-4 font-medium text-[var(--text-muted)]">
                  {lang === 'es' ? 'Ingreso mensual estimado' : 'Estimated monthly income'}
                </p>
                <p className="mt-2 font-mono text-2xl font-bold tabular-nums">
                  {summary.monthlyIncome > 0
                    ? formatCurrency(summary.monthlyIncome, curr, true)
                    : lang === 'es'
                      ? 'Sin configurar'
                      : 'Not set'}
                </p>
              </div>
              <p className="mt-3 text-xs text-[var(--text-secondary)]">
                {PAY_CYCLE_LABELS[profile.payCycle][lang]}
              </p>
            </div>

            <div className="flex h-full flex-col justify-between rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6">
              <div>
                <p className="min-h-[20px] text-xs leading-4 font-medium text-[var(--text-muted)]">
                  {lang === 'es' ? 'Gastos esenciales protegidos' : 'Protected essentials'}
                </p>
                <p className="mt-2 font-mono text-2xl font-bold tabular-nums">
                  {summary.essentialsTotal > 0
                    ? formatCurrency(summary.essentialsTotal, curr, true)
                    : lang === 'es'
                      ? 'Sin registrar'
                      : 'None logged'}
                </p>
              </div>
              <p className="mt-3 text-xs text-[var(--text-secondary)]">
                {lang === 'es'
                  ? 'Base fija: vivienda, canasta y transporte'
                  : 'Fixed core: housing, groceries & transit'}
              </p>
            </div>

            <div className="flex h-full flex-col justify-between rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6">
              <div>
                <div className="flex min-h-[20px] items-start justify-between gap-2">
                  <p className="text-xs leading-4 font-medium text-[var(--text-muted)]">
                    {lang === 'es' ? 'Salud + ocio sin culpa' : 'Health + guilt-free fun'}
                  </p>
                  <span className="shrink-0 text-[11px] font-semibold text-[var(--accent-positive)]">
                    {lang === 'es' ? 'Protegido' : 'Protected'}
                  </span>
                </div>
                <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[var(--accent-positive)]">
                  {formatCurrency(summary.healthWellness + summary.funFund, curr, true)}
                </p>
              </div>
              <p className="mt-3 text-xs text-[var(--text-secondary)]">
                {lang === 'es'
                  ? 'Respetado para cuidar tus hábitos'
                  : 'Protected balance to avoid burnout'}
              </p>
            </div>

            <div className="flex h-full flex-col justify-between rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6">
              <div>
                <div className="flex min-h-[20px] items-start justify-between gap-2">
                  <p className="text-xs leading-4 font-medium text-[var(--text-muted)]">
                    {lang === 'es' ? 'Gastos pequeños + suscripciones' : 'Small spends + active subs'}
                  </p>
                  <span
                    className={`shrink-0 text-[11px] font-semibold ${
                      leakAndSubscriptionClear
                        ? 'text-[var(--text-muted)]'
                        : leakAndSubscriptionNeedsAlert
                          ? 'text-[var(--accent-terracotta)]'
                          : 'text-[var(--fm-cautela)]'
                    }`}
                  >
                    {leakAndSubscriptionClear
                      ? lang === 'es' ? 'Sin alertas' : 'Clear'
                      : leakAndSubscriptionNeedsAlert
                        ? lang === 'es' ? 'Alerta' : 'Review'
                        : lang === 'es' ? 'Revisar' : 'Watch'}
                  </span>
                </div>
                <p
                  className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
                    leakAndSubscriptionClear
                      ? 'text-[var(--text-primary)]'
                      : leakAndSubscriptionNeedsAlert
                        ? 'text-[var(--accent-terracotta)]'
                        : 'text-[var(--fm-cautela)]'
                  }`}
                >
                  {formatCurrency(leakAndSubscriptionTotal, curr, true)}
                </p>
              </div>
              <p className="mt-3 text-xs text-[var(--text-secondary)]">
                {leakAndSubscriptionClear
                  ? lang === 'es'
                    ? 'No hay fugas ni suscripciones activas registradas.'
                    : 'No small spends or active subscriptions are recorded.'
                  : summary.reclaimedSubscriptionsAnnual > 0
                  ? lang === 'es'
                    ? `Ya recuperas ${formatCurrency(summary.reclaimedSubscriptionsAnnual, curr, true)} al año pausando`
                    : `Saving ${formatCurrency(summary.reclaimedSubscriptionsAnnual, curr, true)}/yr by rotating`
                  : lang === 'es'
                    ? 'Revísalo en Movimientos y archivo'
                    : 'Review in Activity & import'}
              </p>
            </div>
          </div>

          {/* Protected Buckets + Hybrid Commute + Grocery Benchmark */}
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 lg:col-span-7">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-semibold">
                  {lang === 'es'
                    ? 'Cómo se reparte tu dinero'
                    : 'Balanced budget breakdown'}
                </h2>
                <span className="text-xs text-[var(--text-muted)]">
                  {lang === 'es' ? `Paso ${ladder.currentStage} de 4` : `Stage ${ladder.currentStage} of 4`}
                </span>
              </div>

              <div className="mt-4 space-y-4">
                {[
                  {
                    label: lang === 'es' ? 'Vivienda y servicios (alquiler, luz, internet)' : 'Housing & utilities (rent, power, internet)',
                    amount: summary.housingUtilities,
                    note: lang === 'es' ? 'Base fija protegida' : 'Fixed core bills',
                  },
                  {
                    label: lang === 'es' ? 'Canasta básica / supermercado' : 'Groceries / essential food',
                    amount: summary.groceries,
                    note:
                      summary.groceryRatio > 1.25
                        ? lang === 'es'
                          ? `Por encima de la referencia del hogar (${formatCurrency(summary.groceryBenchmarkMonthly, curr, true)})`
                          : `Above household reference (${formatCurrency(summary.groceryBenchmarkMonthly, curr, true)})`
                        : lang === 'es'
                          ? `En rango sano frente a ${formatCurrency(summary.groceryBenchmarkMonthly, curr, true)} de referencia`
                          : `Healthy vs. ${formatCurrency(summary.groceryBenchmarkMonthly, curr, true)} reference`,
                  },
                  {
                    label: lang === 'es' ? 'Transporte esencial (público + gasolina ocasional)' : 'Essential commute (transit + occasional fuel)',
                    amount: summary.essentialCommute,
                    note:
                      summary.onDemandMobility > 0
                        ? lang === 'es'
                          ? `Viajes y entregas por aplicación aparte: ${formatCurrency(summary.onDemandMobility, curr)}`
                          : `On-demand rides/delivery tracked separately: ${formatCurrency(summary.onDemandMobility, curr)}`
                        : lang === 'es'
                          ? 'Transporte diario y gasolina equilibrados'
                          : 'Hybrid commute protected',
                  },
                  {
                    label: lang === 'es' ? 'Salud, ejercicio y bienestar' : 'Health & wellness',
                    amount: summary.healthWellness,
                    note: lang === 'es' ? 'Cuidado esencial' : 'Essential upkeep',
                  },
                  {
                    label: lang === 'es' ? 'Fondo de ocio sin culpa' : 'Guilt-free fun fund',
                    amount: summary.funFund,
                    note: lang === 'es' ? 'Disfrute sostenible' : 'Sustainable leisure',
                  },
                  {
                    label: lang === 'es' ? 'Gastos pequeños + entregas + suscripciones' : 'Small spends + delivery + subscriptions',
                    amount: summary.microLeaks + summary.onDemandMobility + summary.activeSubscriptionsMonthly,
                    note: lang === 'es' ? 'Donde más rápido puedes recuperar dinero' : 'Fastest area to free up cash',
                  },
                ].map((row) => {
                  const pct =
                    summary.monthlyIncome > 0
                      ? Math.min(100, Math.round((row.amount / summary.monthlyIncome) * 100))
                      : 0;
                  return (
                    <div key={row.label} className="space-y-1.5">
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="font-medium text-[var(--text-primary)]">{row.label}</span>
                        <span className="font-mono font-semibold tabular-nums">
                          {formatCurrency(row.amount, curr)} ({pct}%)
                        </span>
                      </div>
                      <progress
                        className={`fm-meter h-2 w-full ${row.note.includes("recuperar")||row.note.includes("free up")?(pct>=15?"text-[var(--fm-deuda)]":pct>=8?"text-[var(--fm-cautela)]":"text-[var(--fm-positivo)]"):pct>=45?"text-[var(--fm-cautela)]":"text-[var(--fm-accion)]"}`}
                        value={pct}
                        max={100}
                        aria-label={`${row.label}: ${pct}%`}
                      />
                      <p className="text-[11px] text-[var(--text-muted)]">{row.note}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right Column: Income, Household Config & Tutor Shortcut */}
            <div className="space-y-4 lg:col-span-5">
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <Bus className="h-4 w-4 text-[var(--accent-emerald)]" aria-hidden="true" />
                  <span>
                    {lang === 'es' ? 'Ingreso base y tamaño del hogar' : 'Base income & household size'}
                  </span>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="ov-income"
                      className="block text-xs text-[var(--text-secondary)]"
                    >
                      {profile.payroll
                        ? lang === 'es'
                          ? `Neto por pago (${curr})`
                          : `Net per pay (${curr})`
                        : lang === 'es'
                          ? `Ingreso por pago (${curr})`
                          : `Income per pay (${curr})`}
                    </label>
                    <input
                      id="ov-income"
                      type="number"
                      inputMode="decimal"
                      min="0"
                      value={profile.incomePerCycle}
                      onChange={(e) =>
                        onUpdateProfile({incomePerCycle: Math.max(0, Number(e.target.value) || 0)})
                      }
                      className="mt-1 min-h-[40px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 font-mono text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ov-household"
                      className="block text-xs text-[var(--text-secondary)]"
                    >
                      {lang === 'es' ? 'Personas en casa' : 'Household size'}
                    </label>
                    <input
                      id="ov-household"
                      type="number"
                      min="1"
                      max="12"
                      value={profile.householdSize}
                      onChange={(e) =>
                        onUpdateProfile({householdSize: Math.max(1, Number(e.target.value) || 1)})
                      }
                      className="mt-1 min-h-[40px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 font-mono text-sm tabular-nums"
                    />
                  </div>
                </div>

                {profile.payroll && (
                  <div className="mt-3 space-y-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-xs">
                    <p className="text-[11px] font-medium text-[var(--accent-emerald)]">
                      {activeCountryPreset.countryLabel[lang]} ·{' '}
                      {lang === 'es'
                        ? `${payrollAnnualCount} pagas/año`
                        : `${payrollAnnualCount} pays/yr`}
                    </p>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[var(--text-secondary)]">
                        {lang === 'es' ? 'Salario bruto por pago' : 'Gross pay per cycle'}
                      </span>
                      <span className="font-mono font-medium tabular-nums">
                        {formatCurrency(profile.payroll.grossPerCycle, curr)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[var(--text-secondary)]">
                        {lang === 'es' ? 'Deducciones estimadas' : 'Estimated deductions'}
                      </span>
                      <span className="font-mono font-medium tabular-nums text-[var(--accent-terracotta)]">
                        -{formatCurrency(Math.max(0, profile.payroll.grossPerCycle - profile.payroll.netPerCycle), curr)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-1.5">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {lang === 'es' ? 'Neto disponible por pago' : 'Available net per cycle'}
                      </span>
                      <span className="font-mono font-bold tabular-nums text-[var(--accent-emerald)]">
                        {formatCurrency(profile.payroll.netPerCycle, curr)}
                      </span>
                    </div>
                    <p className="text-[11px] leading-snug text-[var(--text-muted)]">
                      {lang === 'es'
                        ? 'Tu presupuesto usa el monto neto que realmente recibes. Si editas el campo superior, recalculamos el bruto referencial.'
                        : 'Your budget uses your available net pay. Editing the field above updates the estimated gross pay.'}
                    </p>
                  </div>
                )}

                <button
                  type="button"
                  onClick={onOpenPayroll}
                  className="mt-3 inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent-emerald)] hover:text-[var(--accent-emerald)]"
                >
                  <Calculator className="h-3.5 w-3.5 shrink-0 text-[var(--accent-emerald)]" aria-hidden="true" />
                  <span>
                    {profile.payroll
                      ? lang === 'es'
                        ? 'Editar salario y deducciones'
                        : 'Edit salary & deductions'
                      : lang === 'es'
                        ? 'Configurar salario y deducciones'
                        : 'Set up salary & deductions'}
                  </span>
                </button>

                <div className="mt-3 flex items-center justify-between border-t border-[var(--border-hairline)] pt-3 text-xs">
                  <span className="text-[var(--text-secondary)]">
                    {lang === 'es' ? 'Dinero libre estimado al mes' : 'Estimated free cash per month'}
                  </span>
                  <span
                    className={`font-mono font-bold tabular-nums ${
                      summary.netMonthlyCashflow >= 0
                        ? 'text-[var(--accent-emerald)]'
                        : 'text-[var(--accent-terracotta)]'
                    }`}
                  >
                    {formatCurrency(summary.netMonthlyCashflow, curr)}
                  </span>
                </div>
              </div>

              {/* Independent / Driver Net Real Earnings Calculator */}
              {profile.mode === 'freelancer' && (
                <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <Wallet className="h-4 w-4 text-[var(--accent-emerald)]" aria-hidden="true" />
                    <span>
                      {lang === 'es'
                        ? 'Ganancia real (independiente / conductor)'
                        : 'Freelancer & driver real net earnings'}
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2.5">
                    <div>
                      <label htmlFor="gig-gross" className="block text-[11px] text-[var(--text-muted)]">
                        {lang === 'es' ? 'Ingresos totales al mes' : 'Monthly gross'}
                      </label>
                      <input
                        id="gig-gross"
                        type="number"
                        inputMode="decimal"
                        min="0"
                        value={profile.gigInputs.grossMonthly}
                        onChange={(e) =>
                          onUpdateGigInputs({grossMonthly: Math.max(0, Number(e.target.value) || 0)})
                        }
                        className="mt-1 min-h-[38px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 font-mono text-xs tabular-nums"
                      />
                    </div>
                    <div>
                      <label htmlFor="gig-fee" className="block text-[11px] text-[var(--text-muted)]">
                        {lang === 'es' ? 'Comisión de la app (%)' : 'Platform fee (%)'}
                      </label>
                      <input
                        id="gig-fee"
                        type="number"
                        inputMode="decimal"
                        min="0"
                        max="80"
                        value={profile.gigInputs.platformFeePct}
                        onChange={(e) =>
                          onUpdateGigInputs({
                            platformFeePct: Math.max(0, Math.min(80, Number(e.target.value) || 0)),
                          })
                        }
                        className="mt-1 min-h-[38px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 font-mono text-xs tabular-nums"
                      />
                    </div>
                    <div>
                      <label htmlFor="gig-fuel" className="block text-[11px] text-[var(--text-muted)]">
                        {lang === 'es' ? 'Gasolina al mes' : 'Fuel per month'}
                      </label>
                      <input
                        id="gig-fuel"
                        type="number"
                        inputMode="decimal"
                        min="0"
                        value={profile.gigInputs.fuelMonthly}
                        onChange={(e) =>
                          onUpdateGigInputs({fuelMonthly: Math.max(0, Number(e.target.value) || 0)})
                        }
                        className="mt-1 min-h-[38px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 font-mono text-xs tabular-nums"
                      />
                    </div>
                    <div>
                      <label htmlFor="gig-maint" className="block text-[11px] text-[var(--text-muted)]">
                        {lang === 'es' ? 'Mantenimiento' : 'Maintenance'}
                      </label>
                      <input
                        id="gig-maint"
                        type="number"
                        inputMode="decimal"
                        min="0"
                        value={profile.gigInputs.maintenanceMonthly}
                        onChange={(e) =>
                          onUpdateGigInputs({
                            maintenanceMonthly: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="mt-1 min-h-[38px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 font-mono text-xs tabular-nums"
                      />
                    </div>
                  </div>
                  <div className="mt-3 space-y-1 border-t border-[var(--border-hairline)] pt-3 text-xs">
                    <div className="flex justify-between">
                      <span className="text-[var(--text-secondary)]">
                        {lang === 'es' ? 'Ganancia limpia antes de impuestos' : 'Real net before taxes'}
                      </span>
                      <span className="font-mono font-bold tabular-nums text-[var(--accent-emerald)]">
                        {formatCurrency(gigNet.netBeforeTax, curr)} ({gigNet.realMarginPct.toFixed(0)}%)
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--text-secondary)]">
                        {lang === 'es'
                          ? `Apartado sugerido para impuestos (${profile.businessTaxReserveRate}%)`
                          : `Suggested tax reserve (${profile.businessTaxReserveRate}%)`}
                      </span>
                      <span className="font-mono font-semibold tabular-nums">
                        {formatCurrency(summary.taxReserveRecommended, curr)}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Quick Tutor & Wellness Card */}
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <HeartPulse className="h-4 w-4 text-[var(--accent-emerald)]" aria-hidden="true" />
                    <span>
                      {lang === 'es' ? 'Siguiente paso sugerido' : 'Suggested next step'}
                    </span>
                  </div>
                  <AmbientSparkles className="h-4 w-4 text-[var(--accent-ochre)]" />
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {debts.some((d) => d.apr >= 15)
                    ? lang === 'es'
                      ? 'Tienes una deuda con más de 15% de interés anual. Abre el simulador de deudas o pregunta al tutor cómo ahorrar meses e intereses.'
                      : 'You carry debt above 15% annual interest. Open the debt simulator or ask the tutor how extra payments save months and interest.'
                    : lang === 'es'
                      ? 'Tu presupuesto está equilibrado. Revisa tus suscripciones pausables o simula tus metas a varios años.'
                      : 'Your budget is balanced. Check subscriptions you can pause or simulate your multi-year savings goals.'}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigate('simulator')}
                    className="fm-btn-secondary min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold"
                  >
                    {lang === 'es' ? 'Abrir simulador y deudas' : 'Open simulator & debt'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('teacher')}
                    className="fm-btn-secondary min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-medium"
                  >
                    {lang === 'es' ? 'Preguntar al tutor' : 'Ask the tutor'}
                  </button>
                </div>
              </div>

              {summary.emergencyMonthsCovered !== null && summary.emergencyMonthsCovered < 1 && (
                <div className="rounded-2xl border border-[var(--accent-ochre)]/40 bg-[var(--accent-ochre-soft)] p-4 text-xs">
                  <div className="flex items-center gap-2 font-semibold text-[var(--accent-ochre)]">
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      {lang === 'es'
                        ? `Cautela · Colchón inicial: ${summary.emergencyMonthsCovered.toFixed(1)} meses`
                        : `Caution · Starter buffer: ${summary.emergencyMonthsCovered.toFixed(1)} months`}
                    </span>
                  </div>
                  <p className="mt-1 text-[var(--text-primary)]">
                    {lang === 'es'
                      ? 'Completa 1 mes de gastos básicos antes de arriesgar dinero en bolsa o criptomonedas.'
                      : 'Build 1 month of essential bills before putting money into stocks or crypto.'}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
