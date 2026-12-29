import React, {useEffect, useRef, useState} from 'react';
import {
  ArrowUpRight,
  Calculator,
  CheckSquare,
  MessageSquareText,
  Plus,
  ShieldAlert,
  Square,
  Target,
  Trash2,
  Wallet,
  X,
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

import {PWAInstallButton, TutorCompassIcon} from './BrandLogo';
import {Disclosure} from './ui/Disclosure';
import {usePWAInstall} from '../hooks/usePWAInstall';
import {
  dismissPWAInstallBanner,
  isPWAInstallBannerDismissed,
} from '../services/pwaInstallPreferences';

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
  const es = lang === 'es';
  const curr = profile.currency;
  const categories = Object.keys(CATEGORY_LABELS) as TransactionCategory[];
  const defaultPeriod = getDefaultBudgetPeriod(transactions);
  const transactionPeriods = Array.from(
    new Set(
      transactions
        .map((transaction) => transaction.date.slice(0, 7))
        .filter((period) => /^\d{4}-(0[1-9]|1[0-2])$/.test(period)),
    ),
  ).sort().reverse();
  const periodOptions = transactions.length > 0
    ? Array.from(new Set([defaultPeriod, ...transactionPeriods])).sort().reverse()
    : [];
  const [selectedPeriod, setSelectedPeriod] = useState('');
  const activePeriod = periodOptions.includes(selectedPeriod) ? selectedPeriod : defaultPeriod;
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
  const [savingsOpenSignal, setSavingsOpenSignal] = useState(0);
  const [installBannerDismissed, setInstallBannerDismissed] = useState(
    () => isPWAInstallBannerDismissed(),
  );
  const {isInstalled} = usePWAInstall();
  const savingsSectionRef = useRef<HTMLDivElement | null>(null);
  const displayName = getProfileDisplayName(profile, lang);
  const displayRole = getRoleDisplayLabel(profile, lang);
  const summary = computeBudgetSummary(
    profile,
    transactions,
    subscriptions,
    activePeriod,
  );
  const envelopeAlerts = computeEnvelopeAlerts(transactions, state.envelopes ?? [], activePeriod);
  const envelopes = state.envelopes ?? [];
  const goals = state.savingsGoals ?? [];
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

  const hasIncome = summary.monthlyIncome > 0;
  const hasEssentials = summary.essentialsTotal > 0;
  const netCashflow = Math.round(summary.netMonthlyCashflow * 100) / 100;
  const goalsCompleted = goals.filter((goal) => computeSavingsGoalProgress(goal).completed).length;
  const envelopeAlertsCount = envelopeAlerts.filter((envelope) => envelope.alertLevel !== 'ok').length;
  const launchpadCompleted = LAUNCHPAD_MICRO_MISSIONS.filter((mission) =>
    completedMicroMissions.includes(mission.id),
  ).length;
  const nextLaunchpadMission = LAUNCHPAD_MICRO_MISSIONS.find(
    (mission) => mission.capitalRequired === 0 && !completedMicroMissions.includes(mission.id),
  );
  const cycleIncome = profile.payroll ? profile.payroll.netPerCycle : profile.incomePerCycle;

  const formatPeriodLabel = (period: string): string => {
    const match = /^(\d{4})-(\d{2})$/.exec(period);
    if (!match) return period;
    const date = new Date(Number(match[1]), Number(match[2]) - 1, 1);
    const formatted = formatLocalizedDate(date, profile.region, lang, {
      month: 'long',
      year: 'numeric',
    });
    return formatted.charAt(0).toUpperCase() + formatted.slice(1);
  };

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

  const openSavingsGoalComposer = () => {
    setShowGoalForm(true);
    setSavingsOpenSignal((count) => count + 1);
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        savingsSectionRef.current?.scrollIntoView({block: 'start'});
      });
    });
  };

  const incomeDisplay = hasIncome
    ? formatCurrency(summary.monthlyIncome, curr)
    : es
      ? 'Sin configurar'
      : 'Not set';
  const essentialsDisplay = hasEssentials
    ? formatCurrency(summary.essentialsTotal, curr)
    : es
      ? 'Sin registrar'
      : 'None logged';

  let leftOverLabel = es ? 'Te queda' : 'Left over';
  let leftOverValue = es ? 'Sin configurar' : 'Not set';
  let leftOverSubtitle = es
    ? 'Falta registrar ingresos para calcularlo'
    : 'Add income to calculate this';
  let leftOverTone = 'text-[var(--text-muted)]';
  if (hasIncome) {
    if (netCashflow > 0) {
      leftOverLabel = es ? 'Te queda' : 'Left over';
      leftOverValue = formatCurrency(netCashflow, curr);
      leftOverSubtitle = es
        ? 'Ingreso del periodo menos gastos registrados'
        : 'Income minus recorded spending this period';
      leftOverTone = 'text-[var(--accent-positive)]';
    } else if (netCashflow < 0) {
      leftOverLabel = es ? 'Te falta' : 'Shortfall';
      leftOverValue = formatCurrency(Math.abs(netCashflow), curr);
      leftOverSubtitle = es
        ? 'Tus gastos superan lo que entra este periodo'
        : 'Spending is above income for this period';
      leftOverTone = 'text-[var(--accent-terracotta)]';
    } else {
      leftOverLabel = es ? 'Te queda' : 'Left over';
      leftOverValue = formatCurrency(0, curr);
      leftOverSubtitle = es
        ? 'Al día: sin sobrante ni déficit'
        : 'Balanced: nothing left over or short';
      leftOverTone = 'text-[var(--text-primary)]';
    }
  }

  let nextStep: {
    title: string;
    detail: string;
    actionLabel: string;
    onAction: () => void;
    meta?: string;
  };

  if (profile.mode === 'launchpad') {
    const runwayMeta = summary.survivalRunwayWeeks === null
      ? es
        ? 'Agrega gastos esenciales para estimar cuántas semanas cubre tu ahorro.'
        : 'Add essential bills to estimate how many weeks your savings cover.'
      : es
        ? `Tu ahorro cubre ${summary.survivalRunwayWeeks.toFixed(1)} semanas de gastos esenciales.`
        : `Your savings cover ${summary.survivalRunwayWeeks.toFixed(1)} weeks of essential bills.`;
    if (nextLaunchpadMission) {
      nextStep = {
        title: nextLaunchpadMission.title[lang],
        detail: nextLaunchpadMission.action[lang],
        actionLabel: es ? 'Marcar paso como hecho' : 'Mark step as done',
        onAction: () => onToggleLaunchpadMission(nextLaunchpadMission.id),
        meta: runwayMeta,
      };
    } else {
      nextStep = {
        title: es ? 'Completaste los pasos diarios de $0' : 'You completed the $0 daily steps',
        detail: es
          ? 'Sigue con un reto o abre el simulador para planear tu siguiente ingreso.'
          : 'Continue with a challenge or open the simulator to plan your next income.',
        actionLabel: es ? 'Ver retos' : 'Open challenges',
        onAction: () => onNavigate('hub'),
        meta: runwayMeta,
      };
    }
  } else if (!hasIncome) {
    nextStep = {
      title: es ? 'Configura cuánto dinero entra' : 'Set up your income',
      detail: es
        ? 'Agrega tu pago o empieza con el salario para calcular tu presupuesto real.'
        : 'Add your pay or salary details to calculate your real budget.',
      actionLabel: es ? 'Configurar ingreso' : 'Set up income',
      onAction: onOpenPayroll,
    };
  } else if (!hasEssentials) {
    nextStep = {
      title: es ? 'Registra tus gastos esenciales' : 'Log your essential bills',
      detail: es
        ? 'Agrega vivienda, comida o transporte para ver cuánto te queda de verdad.'
        : 'Add housing, food, or transit to see what you really have left.',
      actionLabel: es ? 'Agregar primer gasto' : 'Log first bill',
      onAction: onOpenQuickLog,
    };
  } else if (netCashflow < 0) {
    nextStep = {
      title: es ? 'Tu presupuesto está en déficit' : 'Your plan is short this month',
      detail: es
        ? `Te faltan ${formatCurrency(Math.abs(netCashflow), curr)} este periodo. Prueba ajustes en el simulador diario.`
        : `You are ${formatCurrency(Math.abs(netCashflow), curr)} short this period. Try adjustments in the everyday simulator.`,
      actionLabel: es ? 'Abrir simulador diario' : 'Open everyday simulator',
      onAction: () => onNavigate('simulator'),
    };
  } else if (ladder.highInterestDebtTotal > 0) {
    nextStep = {
      title: es ? 'Prioriza tu deuda con interés alto' : 'Tackle high-interest debt',
      detail: es
        ? `Tienes ${formatCurrency(ladder.highInterestDebtTotal, curr)} en deuda con 12% o más. Compara abonos extra en el simulador.`
        : `You have ${formatCurrency(ladder.highInterestDebtTotal, curr)} in debt at 12% or more. Compare extra payments in the simulator.`,
      actionLabel: es ? 'Ver plan de pago' : 'See payoff plan',
      onAction: () => onNavigate('simulator'),
    };
  } else if (summary.emergencyMonthsCovered !== null && summary.emergencyMonthsCovered < 1) {
    nextStep = {
      title: es ? 'Empieza tu colchón de emergencia' : 'Start your emergency cushion',
      detail: es
        ? `Cubres ${summary.emergencyMonthsCovered.toFixed(1)} de 1 mes de gastos esenciales. Crea una meta para separar tu primer mes.`
        : `You cover ${summary.emergencyMonthsCovered.toFixed(1)} of 1 month of essential bills. Create a goal to set aside your first month.`,
      actionLabel: es ? 'Crear meta de ahorro' : 'Create savings goal',
      onAction: openSavingsGoalComposer,
    };
  } else {
    nextStep = {
      title: es ? 'Tu plan está encaminado' : 'Your plan is on track',
      detail: es
        ? 'Revisa tus gastos o simula tu siguiente meta con calma.'
        : 'Review your spending or simulate your next goal.',
      actionLabel: es ? 'Simular una meta' : 'Simulate a goal',
      onAction: () => onNavigate('simulator'),
    };
  }

  const essentialsSubtotal = summary.housingUtilities + summary.groceries;
  const breakdownRows: Array<{
    key: string;
    label: string;
    amount: number;
    displayAmount?: string;
    note: string;
    watchLeaks?: boolean;
  }> = [
    {
      key: 'essentials',
      label: es ? 'Esenciales (vivienda y comida)' : 'Essentials (housing and food)',
      amount: essentialsSubtotal,
      displayAmount:
        essentialsSubtotal > 0
          ? formatCurrency(essentialsSubtotal, curr)
          : es
            ? 'Sin registrar'
            : 'None logged',
      note:
        essentialsSubtotal <= 0
          ? es
            ? 'Agrega vivienda y comida para ver tu base fija'
            : 'Add housing and food to see your fixed core'
          : summary.groceries <= 0
            ? es
              ? 'Sin supermercado registrado este periodo'
              : 'No groceries logged this period'
            : summary.groceryRatio > 1.25
              ? es
                ? `Supermercado por encima de la referencia del hogar (${formatCurrency(summary.groceryBenchmarkMonthly, curr)})`
                : `Groceries above household reference (${formatCurrency(summary.groceryBenchmarkMonthly, curr)})`
              : es
                ? `Canasta en rango sano frente a ${formatCurrency(summary.groceryBenchmarkMonthly, curr)} de referencia`
                : `Groceries healthy vs. ${formatCurrency(summary.groceryBenchmarkMonthly, curr)} reference`,
    },
    {
      key: 'commute',
      label: es ? 'Transporte esencial' : 'Essential commute',
      amount: summary.essentialCommute,
      note:
        summary.onDemandMobility > 0
          ? es
            ? `Viajes por aplicación aparte: ${formatCurrency(summary.onDemandMobility, curr)}`
            : `On-demand rides tracked separately: ${formatCurrency(summary.onDemandMobility, curr)}`
          : es
            ? 'Transporte diario y gasolina ocasional'
            : 'Daily transit and occasional fuel',
    },
    {
      key: 'health',
      label: es ? 'Salud y bienestar' : 'Health & wellness',
      amount: summary.healthWellness,
      note: es ? 'Cuidado esencial' : 'Essential care',
    },
    {
      key: 'fun',
      label: es ? 'Ocio sin culpa' : 'Guilt-free fun',
      amount: summary.funFund,
      note: es ? 'Disfrute sostenible' : 'Sustainable leisure',
    },
    {
      key: 'subscriptions',
      label: es ? 'Suscripciones activas' : 'Active subscriptions',
      amount: summary.activeSubscriptionsMonthly,
      note:
        summary.activeSubscriptionsMonthly > 0
          ? es
            ? 'Suscripciones activas este periodo'
            : 'Active subscriptions this period'
          : es
            ? 'Ninguna activa'
            : 'None active',
      watchLeaks: true,
    },
    {
      key: 'micro_leaks',
      label: es ? 'Gastos hormiga' : 'Small spends',
      amount: summary.microLeaks,
      note: es ? 'Compras pequeñas repetidas' : 'Repeated small purchases',
      watchLeaks: true,
    },
    {
      key: 'debt',
      label: es ? 'Pagos de deuda' : 'Debt payments',
      amount: summary.debtPayments,
      note: es ? 'Pagos registrados a deudas' : 'Recorded debt payments',
    },
    {
      key: 'savings',
      label: es ? 'Ahorro registrado' : 'Recorded savings',
      amount: summary.recordedSavings,
      note: es ? 'Aportes a metas o ahorro' : 'Goal contributions or savings',
    },
  ];

  const breakdownSummary = es
    ? `Esenciales ${essentialsDisplay} · Deudas ${formatCurrency(summary.debtPayments, curr)} · Ahorro ${formatCurrency(summary.recordedSavings, curr)}`
    : `Essentials ${essentialsDisplay} · Debt ${formatCurrency(summary.debtPayments, curr)} · Savings ${formatCurrency(summary.recordedSavings, curr)}`;

  const envelopeSummary =
    envelopes.length === 0
      ? es
        ? 'Sin límites todavía'
        : 'No limits yet'
      : es
        ? `${envelopes.length} ${envelopes.length === 1 ? 'límite' : 'límites'}${
            envelopeAlertsCount > 0 ? ` · ${envelopeAlertsCount} en alerta` : ''
          }`
        : `${envelopes.length} ${envelopes.length === 1 ? 'limit' : 'limits'}${
            envelopeAlertsCount > 0 ? ` · ${envelopeAlertsCount} in alert` : ''
          }`;

  const goalsSummary =
    goals.length === 0
      ? es
        ? 'Sin metas todavía'
        : 'No goals yet'
      : es
        ? `${goals.length} ${goals.length === 1 ? 'meta' : 'metas'} · ${goalsCompleted} ${
            goalsCompleted === 1 ? 'completada' : 'completadas'
          }`
        : `${goals.length} ${goals.length === 1 ? 'goal' : 'goals'} · ${goalsCompleted} completed`;

  const incomeSummary = `${cycleIncome > 0 ? formatCurrency(cycleIncome, curr) : es ? 'Sin configurar' : 'Not set'} · ${profile.householdSize} ${
    es
      ? profile.householdSize === 1
        ? 'persona'
        : 'personas'
      : profile.householdSize === 1
        ? 'person'
        : 'people'
  }`;

  const launchpadSummary = es
    ? `${launchpadCompleted}/${LAUNCHPAD_MICRO_MISSIONS.length} pasos · ${
        summary.survivalRunwayWeeks === null
          ? 'faltan esenciales'
          : `${summary.survivalRunwayWeeks.toFixed(1)} semanas`
      }`
    : `${launchpadCompleted}/${LAUNCHPAD_MICRO_MISSIONS.length} steps · ${
        summary.survivalRunwayWeeks === null
          ? 'add essentials'
          : `${summary.survivalRunwayWeeks.toFixed(1)} weeks`
      }`;

  const freelancerSummary = es
    ? `Neto ${formatCurrency(gigNet.netBeforeTax, curr)} · Impuestos ${profile.businessTaxReserveRate}%`
    : `Net ${formatCurrency(gigNet.netBeforeTax, curr)} · Tax ${profile.businessTaxReserveRate}%`;

  const disclosureTitle = (title: string, detail: string) => (
    <span className="flex min-w-0 items-center gap-2">
      <span className="shrink-0 text-xs font-semibold text-[var(--text-primary)]">{title}</span>
      <span className="min-w-0 truncate text-[11px] font-normal text-[var(--text-muted)]">{detail}</span>
    </span>
  );

  return (
    <div className="min-w-0 space-y-5">
      {/* Calm header: greeting, mode/cycle/period controls, prominent Quick Log, discreet Challenges */}
      <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[var(--text-muted)]">
              {es ? 'Hola' : 'Hi'}, {displayName} · {displayRole}
            </p>
            <h1 className="mt-0.5 font-display text-2xl font-bold tracking-tight">
              {profile.mode === 'launchpad'
                ? es
                  ? 'Sin ingresos / Reimpulso: tus semanas de respaldo'
                  : 'Fresh Start mode: weeks your savings cover'
                : es
                  ? 'Resumen de tu dinero y bienestar'
                  : 'Your income & monthly spending plan'}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenQuickLog}
              className="fm-btn-gradient inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold whitespace-nowrap sm:w-auto"
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{es ? 'Agregar actividad' : 'Add activity'}</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('hub')}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-[var(--text-secondary)] underline decoration-[var(--border-control)] underline-offset-4 transition-colors hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
            >
              <Target className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{es ? 'Retos' : 'Challenges'}</span>
            </button>

            {!profile.tourCompleted && (
              <button
                type="button"
                onClick={onOpenTour}
                className="inline-flex min-h-[44px] items-center rounded-lg px-2 text-xs font-semibold text-[var(--accent-emerald)] underline decoration-[var(--border-control)] underline-offset-4 hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
              >
                {es ? 'Guía de 60 segundos' : '60-second tour'}
              </button>
            )}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--border-hairline)] pt-3">
          <div>
            <label htmlFor="mode-select" className="sr-only">
              {es ? 'Tipo de perfil' : 'Profile mode'}
            </label>
            <select
              id="mode-select"
              value={profile.mode}
              onChange={(event) => onUpdateProfile({mode: event.target.value as ProfileMode})}
              className="min-h-[40px] max-w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium"
            >
              {modes.map((mode) => (
                <option key={mode} value={mode}>
                  {PROFILE_MODE_LABELS[mode][lang].title}
                </option>
              ))}
            </select>
          </div>

          {profile.mode !== 'launchpad' && (
            <div>
              <label htmlFor="cycle-select" className="sr-only">
                {es ? 'Frecuencia de pago' : 'Pay cycle'}
              </label>
              <select
                id="cycle-select"
                value={profile.payCycle}
                onChange={(event) => onUpdateProfile({payCycle: event.target.value as PayCycle})}
                className="min-h-[40px] max-w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium"
              >
                {cycles.map((cycle) => (
                  <option key={cycle} value={cycle}>
                    {PAY_CYCLE_LABELS[cycle][lang]}
                  </option>
                ))}
              </select>
            </div>
          )}

          {periodOptions.length > 0 && (
            <label className="flex min-w-0 items-center gap-2 text-[11px] font-medium text-[var(--text-muted)]">
              <span className="shrink-0">{es ? 'Periodo' : 'Period'}</span>
              <select
                id="period-select"
                value={activePeriod}
                onChange={(event) => setSelectedPeriod(event.target.value)}
                className="min-h-[40px] min-w-0 max-w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)]"
              >
                {periodOptions.map((period) => (
                  <option key={period} value={period}>
                    {formatPeriodLabel(period)}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      </section>

      {/* 3 primary human-language numbers */}
      <section
        aria-label={es ? 'Resumen principal' : 'Main summary'}
        className="grid min-w-0 gap-3 sm:grid-cols-3"
      >
        <div className="min-w-0 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5">
          <p className="text-xs font-medium text-[var(--text-muted)]">{es ? 'Dinero que entra' : 'Money in'}</p>
          <p
            className={`mt-1.5 break-words font-mono text-xl font-bold tabular-nums sm:text-2xl ${
              hasIncome ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
            }`}
          >
            {incomeDisplay}
          </p>
          <p className="mt-1.5 text-xs leading-snug text-[var(--text-secondary)]">
            {hasIncome
              ? es
                ? 'Estimado por mes'
                : 'Estimated per month'
              : es
                ? 'Agrega tu ingreso para empezar'
                : 'Add your income to start'}
          </p>
        </div>

        <div className="min-w-0 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            {es ? 'Gastos esenciales' : 'Essential bills'}
          </p>
          <p
            className={`mt-1.5 break-words font-mono text-xl font-bold tabular-nums sm:text-2xl ${
              hasEssentials ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
            }`}
          >
            {essentialsDisplay}
          </p>
          <p className="mt-1.5 text-xs leading-snug text-[var(--text-secondary)]">
            {hasEssentials
              ? es
                ? 'Vivienda, comida y transporte'
                : 'Housing, food, and transit'
              : es
                ? 'Agrega vivienda, comida o transporte'
                : 'Add housing, food, or transit'}
          </p>
        </div>

        <div className="min-w-0 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5">
          <p className="text-xs font-medium text-[var(--text-muted)]">{leftOverLabel}</p>
          <p className={`mt-1.5 break-words font-mono text-xl font-bold tabular-nums sm:text-2xl ${leftOverTone}`}>
            {leftOverValue}
          </p>
          <p className="mt-1.5 text-xs leading-snug text-[var(--text-secondary)]">{leftOverSubtitle}</p>
        </div>
      </section>

      {/* 1 single clear Next Step card based on real state */}
      <section
        aria-labelledby="overview-next-step-title"
        className="fm-card-hero rounded-2xl border border-[var(--accent-emerald)]/35 bg-[var(--bg-surface)] p-4 shadow-sm sm:p-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-[var(--accent-emerald)]">
              {es ? 'Siguiente paso' : 'Next step'}
            </p>
            <h2
              id="overview-next-step-title"
              className="mt-1 break-words font-display text-lg font-semibold text-[var(--text-primary)]"
            >
              {nextStep.title}
            </h2>
            <p className="mt-1 break-words text-xs leading-relaxed text-[var(--text-secondary)]">
              {nextStep.detail}
            </p>
            {nextStep.meta && (
              <p className="mt-2 break-words text-[11px] font-medium text-[var(--text-muted)]">
                {nextStep.meta}
              </p>
            )}
          </div>
          <AmbientSparkles className="h-4 w-4 text-[var(--accent-ochre)]" />
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={nextStep.onAction}
            className="fm-btn-gradient inline-flex min-h-[42px] max-w-full items-center justify-center rounded-xl px-4 py-2 text-xs font-semibold"
          >
            <span className="break-words">{nextStep.actionLabel}</span>
          </button>
          <button
            type="button"
            onClick={onOpenTutor}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-[var(--text-secondary)] underline decoration-[var(--border-control)] underline-offset-4 transition-colors hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
          >
            <TutorCompassIcon size={16} />
            <span>{es ? 'Consultar al Tutor' : 'Ask Tutor'}</span>
          </button>
        </div>
      </section>

      {/* Discreet install row after the primary plan content */}
      {!isInstalled && !installBannerDismissed && (
        <section
          aria-label={es ? 'Instalar FinMentor' : 'Install FinMentor'}
          className="flex flex-col gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/70 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="min-w-0 text-xs leading-snug text-[var(--text-secondary)]">
            <span className="font-semibold text-[var(--text-primary)]">
              {es ? 'Llévala contigo.' : 'Keep it with you.'}
            </span>{' '}
            {es
              ? 'Acceso sin conexión desde tu pantalla de inicio.'
              : 'Offline access from your home screen.'}
          </p>
          <div className="flex shrink-0 items-center gap-1.5">
            <PWAInstallButton
              label={es ? 'Instalar app' : 'Install app'}
              lang={lang}
              variant="card"
              alwaysShow
            />

            <button
              type="button"
              onClick={() => {
                dismissPWAInstallBanner();
                setInstallBannerDismissed(true);
              }}
              aria-label={es ? 'Ocultar sugerencia de instalación' : 'Dismiss install suggestion'}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-canvas)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </section>
      )}

      {/* Below the fold: calm collapsed sections with one-line summaries */}
      <div className="space-y-3">
        <Disclosure
          title={disclosureTitle(es ? 'Desglose del presupuesto' : 'Budget breakdown', breakdownSummary)}
          panelClassName="space-y-4 p-3 sm:p-4"
        >
          <div className="flex items-center justify-between gap-2 text-xs">
            <p className="text-[var(--text-secondary)]">
              {es ? 'Tu dinero por destino en este periodo' : 'Your money by destination this period'}
            </p>
            <span className="shrink-0 text-[11px] text-[var(--text-muted)]">
              {es ? `Paso ${ladder.currentStage} de 4` : `Stage ${ladder.currentStage} of 4`}
            </span>
          </div>

          <div className="space-y-3">
            {breakdownRows.map((row) => {
              const pct =
                summary.monthlyIncome > 0
                  ? Math.min(100, Math.round((row.amount / summary.monthlyIncome) * 100))
                  : 0;
              const meterTone = row.watchLeaks
                ? pct >= 15
                  ? 'text-[var(--fm-deuda)]'
                  : pct >= 8
                    ? 'text-[var(--fm-cautela)]'
                    : 'text-[var(--fm-positivo)]'
                : pct >= 45
                  ? 'text-[var(--fm-cautela)]'
                  : 'text-[var(--fm-accion)]';
              return (
                <div key={row.key} className="min-w-0 space-y-1.5">
                  <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-xs">
                    <span className="min-w-0 break-words font-medium text-[var(--text-primary)]">
                      {row.label}
                    </span>
                    <span className="shrink-0 font-mono font-semibold tabular-nums">
                      {row.displayAmount ?? formatCurrency(row.amount, curr)} ({pct}%)
                    </span>
                  </div>
                  <progress
                    className={`fm-meter h-2 w-full ${meterTone}`}
                    value={pct}
                    max={100}
                    aria-label={`${row.label}: ${pct}%`}
                  />
                  <p className="break-words text-[11px] text-[var(--text-muted)]">{row.note}</p>
                </div>
              );
            })}
          </div>
        </Disclosure>

        <Disclosure
          title={disclosureTitle(es ? 'Límites por categoría' : 'Category budgets', envelopeSummary)}
          panelClassName="space-y-3 p-3 sm:p-4"
        >
          <form
            onSubmit={handleSaveEnvelope}
            className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)_auto]"
          >
            <div className="min-w-0">
              <label htmlFor="envelope-category" className="sr-only">
                {es ? 'Categoría' : 'Category'}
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
                className="min-h-[42px] w-full min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-xs"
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
                {es ? 'Límite mensual' : 'Monthly limit'}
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
                placeholder={es ? 'Límite mensual' : 'Monthly limit'}
                className="min-h-[42px] w-full min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 font-mono text-xs tabular-nums"
              />
            </div>
            <button
              type="submit"
              className="fm-btn-gradient inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              {es ? 'Guardar' : 'Save'}
            </button>
          </form>

          <div className="space-y-3">
            {envelopeAlerts.length === 0 ? (
              <p className="rounded-lg bg-[var(--bg-surface)] p-3 text-xs text-[var(--text-muted)]">
                {es
                  ? 'Aún no tienes límites. Elige una categoría y define su monto mensual.'
                  : 'No limits yet. Choose a category and set its monthly amount.'}
              </p>
            ) : (
              envelopeAlerts.map((envelope) => (
                <div
                  key={envelope.category}
                  className="min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3"
                >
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
                          className={`rounded-full border px-2 py-1 text-[10px] font-bold ${
                            envelope.alertLevel === 'exceeded_100'
                              ? 'border-[var(--accent-terracotta)]/35 bg-[var(--accent-terracotta-soft)] text-[var(--accent-terracotta)]'
                              : 'border-[var(--accent-ochre)]/35 bg-[var(--accent-ochre-soft)] text-[var(--accent-ochre)]'
                          }`}
                        >
                          {envelope.alertLevel === 'exceeded_100'
                            ? es
                              ? 'Superado'
                              : 'Exceeded'
                            : es
                              ? 'Aviso 80%'
                              : '80% warning'}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => onRemoveEnvelope(envelope.category)}
                        aria-label={
                          es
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
                    className={`fm-meter mt-2 h-2 w-full ${
                      envelope.alertLevel === 'exceeded_100'
                        ? 'text-[var(--fm-deuda)]'
                        : envelope.alertLevel === 'warning_80'
                          ? 'text-[var(--fm-cautela)]'
                          : 'text-[var(--fm-positivo)]'
                    }`}
                    value={Math.min(100, envelope.pctUsed)}
                    max={100}
                    aria-label={
                      es
                        ? `Uso del límite: ${envelope.pctUsed}%`
                        : `Limit used: ${envelope.pctUsed}%`
                    }
                  />
                </div>
              ))
            )}
          </div>
        </Disclosure>

        <div ref={savingsSectionRef}>
          <Disclosure
            key={savingsOpenSignal}
            defaultOpen={savingsOpenSignal > 0}
            title={disclosureTitle(es ? 'Metas de ahorro' : 'Savings goals', goalsSummary)}
            panelClassName="space-y-3 p-3 sm:p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-[var(--text-secondary)]">
                {es
                  ? 'Define una meta y actualiza cuánto llevas ahorrado.'
                  : 'Set a target and update how much you have saved.'}
              </p>
              <button
                type="button"
                onClick={() => setShowGoalForm((open) => !open)}
                aria-expanded={showGoalForm}
                className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-xl border border-[var(--border-control)] bg-[var(--bg-surface)] px-2.5 text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--accent-emerald)]"
              >
                {showGoalForm ? (
                  <span>{es ? 'Cerrar' : 'Close'}</span>
                ) : (
                  <>
                    <Plus className="h-3.5 w-3.5 text-[var(--accent-emerald)]" aria-hidden="true" />
                    <span>{es ? 'Nueva meta' : 'New goal'}</span>
                  </>
                )}
              </button>
            </div>

            {showGoalForm && (
              <form
                onSubmit={handleAddGoal}
                className="grid min-w-0 grid-cols-1 gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 sm:grid-cols-2"
              >
                <div className="min-w-0 sm:col-span-2">
                  <label htmlFor="savings-goal-title" className="sr-only">
                    {es ? 'Nombre de la meta' : 'Goal title'}
                  </label>
                  <input
                    id="savings-goal-title"
                    type="text"
                    required
                    maxLength={120}
                    value={goalTitle}
                    onChange={(event) => setGoalTitle(event.target.value)}
                    placeholder={es ? 'Nombre de la meta' : 'Goal title'}
                    className="min-h-[42px] w-full min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs"
                  />
                </div>
                <div className="min-w-0">
                  <label
                    htmlFor="savings-goal-target"
                    className="mb-1 block text-[11px] font-medium text-[var(--text-secondary)]"
                  >
                    {es ? 'Monto objetivo' : 'Target amount'}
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
                    placeholder={es ? 'Monto objetivo' : 'Target amount'}
                    className="min-h-[42px] w-full min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 font-mono text-xs tabular-nums"
                  />
                </div>
                <div className="min-w-0">
                  <label
                    htmlFor="savings-goal-deadline"
                    className="mb-1 block text-[11px] font-medium text-[var(--text-secondary)]"
                  >
                    {es ? 'Fecha objetivo (opcional)' : 'Target date (optional)'}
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
                      {es ? 'Fecha seleccionada:' : 'Selected date:'}{' '}
                      {formatLocalizedDate(goalDeadline, profile.region, lang)}
                    </p>
                  )}
                </div>
                <button
                  type="submit"
                  className="fm-btn-gradient inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold sm:col-span-2"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  {es ? 'Crear meta' : 'Create goal'}
                </button>
              </form>
            )}

            <div className="space-y-3">
              {goals.length === 0 ? (
                <p className="rounded-lg bg-[var(--bg-surface)] p-3 text-xs text-[var(--text-muted)]">
                  {es ? 'Tus metas aparecerán aquí.' : 'Your goals will appear here.'}
                </p>
              ) : (
                goals.map((goal) => {
                  const progress = computeSavingsGoalProgress(goal);
                  return (
                    <div
                      key={goal.id}
                      className="min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3"
                    >
                      <div className="flex min-w-0 items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="break-words text-xs font-semibold">{goal.title}</p>
                          <p className="mt-1 break-words text-[11px] text-[var(--text-secondary)]">
                            {formatCurrency(goal.currentAmount, curr)} / {formatCurrency(goal.targetAmount, curr)}
                            {goal.deadline
                              ? ` · ${es ? 'Fecha' : 'Due'} ${formatLocalizedDate(goal.deadline, profile.region, lang)}`
                              : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onDeleteSavingsGoal(goal.id)}
                          aria-label={es ? `Eliminar meta ${goal.title}` : `Delete ${goal.title} goal`}
                          className="inline-flex min-h-[34px] min-w-[34px] shrink-0 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--accent-terracotta-soft)] hover:text-[var(--accent-terracotta)]"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                      <progress
                        className={`fm-meter mt-2 h-2 w-full ${
                          progress.completed
                            ? 'text-[var(--fm-positivo)]'
                            : progress.pctComplete >= 50
                              ? 'text-[var(--fm-accion)]'
                              : 'text-[var(--fm-cautela)]'
                        }`}
                        value={progress.pctComplete}
                        max={100}
                        aria-label={
                          es
                            ? `Progreso de la meta: ${progress.pctComplete}%`
                            : `Goal progress: ${progress.pctComplete}%`
                        }
                      />
                      <div className="mt-2 flex min-w-0 flex-wrap items-end gap-2">
                        <div className="min-w-[120px] flex-1">
                          <label htmlFor={`goal-current-${goal.id}`} className="sr-only">
                            {es ? 'Monto ahorrado' : 'Saved amount'}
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
                            className="min-h-[38px] w-full min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 font-mono text-xs tabular-nums"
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
                          {es ? 'Actualizar' : 'Update'}
                        </button>
                      </div>
                      <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                        {progress.completed
                          ? es
                            ? 'Meta completada'
                            : 'Goal completed'
                          : es
                            ? `Faltan ${formatCurrency(progress.remaining, curr)}`
                            : `${formatCurrency(progress.remaining, curr)} remaining`}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          </Disclosure>
        </div>

        {profile.mode !== 'launchpad' && (
          <Disclosure
            title={disclosureTitle(es ? 'Ingreso y hogar' : 'Income & household', incomeSummary)}
            panelClassName="space-y-3 p-3 sm:p-4"
          >
            <div className="grid min-w-0 grid-cols-1 gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 sm:grid-cols-2 sm:p-4">
              <div className="min-w-0">
                <label htmlFor="ov-income" className="block text-xs text-[var(--text-secondary)]">
                  {profile.payroll
                    ? es
                      ? `Neto por pago (${curr})`
                      : `Net per pay (${curr})`
                    : es
                      ? `Ingreso por pago (${curr})`
                      : `Income per pay (${curr})`}
                </label>
                <input
                  id="ov-income"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  value={profile.incomePerCycle}
                  onChange={(event) =>
                    onUpdateProfile({incomePerCycle: Math.max(0, Number(event.target.value) || 0)})
                  }
                  className="mt-1 min-h-[42px] w-full min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 font-mono text-sm tabular-nums"
                />
              </div>
              <div className="min-w-0">
                <label htmlFor="ov-household" className="block text-xs text-[var(--text-secondary)]">
                  {es ? 'Personas en casa' : 'Household size'}
                </label>
                <input
                  id="ov-household"
                  type="number"
                  min="1"
                  max="12"
                  value={profile.householdSize}
                  onChange={(event) =>
                    onUpdateProfile({householdSize: Math.max(1, Number(event.target.value) || 1)})
                  }
                  className="mt-1 min-h-[42px] w-full min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 font-mono text-sm tabular-nums"
                />
              </div>
            </div>

            {profile.payroll && (
              <div className="space-y-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 text-xs">
                <p className="text-[11px] font-medium text-[var(--accent-emerald)]">
                  {activeCountryPreset.countryLabel[lang]} ·{' '}
                  {es ? `${payrollAnnualCount} pagas/año` : `${payrollAnnualCount} pays/yr`}
                </p>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--text-secondary)]">
                    {es ? 'Salario bruto por pago' : 'Gross pay per cycle'}
                  </span>
                  <span className="font-mono font-medium tabular-nums">
                    {formatCurrency(profile.payroll.grossPerCycle, curr)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--text-secondary)]">
                    {es ? 'Deducciones estimadas' : 'Estimated deductions'}
                  </span>
                  <span className="font-mono font-medium tabular-nums text-[var(--accent-terracotta)]">
                    -{formatCurrency(Math.max(0, profile.payroll.grossPerCycle - profile.payroll.netPerCycle), curr)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-1.5">
                  <span className="font-semibold text-[var(--text-primary)]">
                    {es ? 'Neto disponible por pago' : 'Available net per cycle'}
                  </span>
                  <span className="font-mono font-bold tabular-nums text-[var(--accent-emerald)]">
                    {formatCurrency(profile.payroll.netPerCycle, curr)}
                  </span>
                </div>
                <p className="text-[11px] leading-snug text-[var(--text-muted)]">
                  {es
                    ? 'Tu presupuesto usa el monto neto que realmente recibes. Si editas el campo superior, recalculamos el bruto referencial.'
                    : 'Your budget uses your available net pay. Editing the field above updates the estimated gross pay.'}
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={onOpenPayroll}
              className="fm-btn-secondary inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold"
            >
              <Calculator className="h-3.5 w-3.5 shrink-0 text-[var(--accent-emerald)]" aria-hidden="true" />
              <span>
                {profile.payroll
                  ? es
                    ? 'Editar salario y deducciones'
                    : 'Edit salary & deductions'
                  : es
                    ? 'Configurar salario y deducciones'
                    : 'Set up salary & deductions'}
              </span>
            </button>

            <div className="flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3 text-xs">
              <span className="text-[var(--text-secondary)]">
                {es ? 'Dinero libre estimado al mes' : 'Estimated free cash per month'}
              </span>
              <span
                className={`font-mono font-bold tabular-nums ${
                  netCashflow >= 0 ? 'text-[var(--accent-emerald)]' : 'text-[var(--accent-terracotta)]'
                }`}
              >
                {hasIncome ? formatCurrency(netCashflow, curr) : es ? 'Sin configurar' : 'Not set'}
              </span>
            </div>
          </Disclosure>
        )}

        {profile.mode === 'launchpad' && (
          <Disclosure
            title={disclosureTitle(es ? 'Pasos diarios y apoyo' : 'Daily steps & support', launchpadSummary)}
            panelClassName="space-y-3 p-3 sm:p-4"
          >
            <div className="grid min-w-0 gap-3 lg:grid-cols-2">
              <div className="min-w-0 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
                <label
                  htmlFor="launchpad-buffer"
                  className="block text-xs text-[var(--text-secondary)]"
                >
                  {es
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
                  onChange={(event) =>
                    onUpdateProfile({liquidSavings: Math.max(0, Number(event.target.value) || 0)})
                  }
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 font-mono text-sm tabular-nums"
                />
                {summary.survivalRunwayWeeks !== null && (
                  <p className="mt-2 text-[11px] text-[var(--text-muted)]">
                    {es
                      ? `Cubre ${summary.survivalRunwayWeeks.toFixed(1)} semanas de gastos esenciales.`
                      : `Covers ${summary.survivalRunwayWeeks.toFixed(1)} weeks of essential bills.`}
                  </p>
                )}
              </div>

              <div className="min-w-0 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
                <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                  {es ? 'Prioridad en gastos básicos' : 'Essential-first priorities'}
                </h3>
                <div className="mt-3 space-y-2 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="text-[var(--text-secondary)]">
                      {es ? 'Vivienda y servicios' : 'Housing & utilities'}
                    </span>
                    <span className="font-mono font-semibold tabular-nums">
                      {formatCurrency(summary.housingUtilities, curr)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[var(--text-secondary)]">
                      {es ? 'Canasta básica' : 'Core groceries'}
                    </span>
                    <span className="font-mono font-semibold tabular-nums">
                      {formatCurrency(summary.groceries, curr)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[var(--text-secondary)]">
                      {es ? 'Transporte para entrevistas' : 'Interview transit'}
                    </span>
                    <span className="font-mono font-semibold tabular-nums">
                      {formatCurrency(summary.essentialCommute, curr)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="min-w-0 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
              <h3 className="font-display text-base font-semibold text-[var(--text-primary)]">
                {es ? 'Pasos diarios: de $0 a tu primer ingreso' : 'Daily steps: from $0 to first income'}
              </h3>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                {es
                  ? 'Acciones prácticas sin capital para estirar tu dinero y generar ingresos.'
                  : 'Zero-capital actions to stretch your savings and bring in first cashflow.'}
              </p>
              <div className="mt-3 divide-y divide-[var(--border-hairline)]">
                {LAUNCHPAD_MICRO_MISSIONS.map((mission) => {
                  const done = completedMicroMissions.includes(mission.id);
                  return (
                    <button
                      key={mission.id}
                      type="button"
                      onClick={() => onToggleLaunchpadMission(mission.id)}
                      aria-pressed={done}
                      className="flex w-full min-w-0 items-start gap-3 py-3 text-left transition-colors hover:bg-[var(--bg-canvas)]/60 focus-visible:outline-2 focus-visible:outline-[var(--accent-emerald)]"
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
                      <span className="min-w-0">
                        <span
                          className={`block break-words text-xs font-semibold sm:text-sm ${
                            done
                              ? 'line-through text-[var(--text-muted)]'
                              : 'text-[var(--text-primary)]'
                          }`}
                        >
                          {mission.title[lang]}
                        </span>
                        <span className="mt-0.5 block break-words text-xs text-[var(--text-secondary)]">
                          {mission.action[lang]}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl border border-[var(--accent-terracotta)]/40 bg-[var(--accent-terracotta-soft)] p-4 text-xs">
              <div className="flex items-center gap-2 font-semibold text-[var(--accent-terracotta)]">
                <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{es ? 'Alerta contra préstamos abusivos' : 'Predatory debt shield'}</span>
              </div>
              <p className="mt-2 leading-relaxed text-[var(--text-primary)]">
                {es
                  ? 'Evita préstamos rápidos "gota a gota", adelantos con 15% a 30% mensual o supuestos cursos que cobran por adelantado. Revisa primero las becas y bolsas de empleo gratuitas.'
                  : 'Avoid triple-digit payday cash advances, informal loan sharks, and "pay-to-work" offers. Check free public and nonprofit programs first.'}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('hub')}
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-[var(--accent-terracotta)]/40 bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--accent-terracotta)] hover:border-[var(--accent-terracotta)]"
                >
                  <span>{es ? 'Ver cursos y empleos gratuitos' : 'Open free upskilling & jobs'}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('teacher')}
                  className="fm-btn-secondary inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold"
                >
                  <MessageSquareText className="h-3.5 w-3.5 text-[var(--accent-emerald)]" aria-hidden="true" />
                  <span>{es ? 'Abrir espacio Tutor' : 'Open Tutor workspace'}</span>
                </button>
              </div>
            </div>
          </Disclosure>
        )}

        {profile.mode === 'freelancer' && (
          <Disclosure
            title={disclosureTitle(es ? 'Herramientas de independiente' : 'Freelancer tools', freelancerSummary)}
            panelClassName="space-y-3 p-3 sm:p-4"
          >
            <div className="min-w-0 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Wallet className="h-4 w-4 text-[var(--accent-emerald)]" aria-hidden="true" />
                <span>
                  {es ? 'Ganancia real (independiente / conductor)' : 'Freelancer & driver real net earnings'}
                </span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2.5">
                <div className="min-w-0">
                  <label htmlFor="gig-gross" className="block text-[11px] text-[var(--text-muted)]">
                    {es ? 'Ingresos totales al mes' : 'Monthly gross'}
                  </label>
                  <input
                    id="gig-gross"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    value={profile.gigInputs.grossMonthly}
                    onChange={(event) =>
                      onUpdateGigInputs({grossMonthly: Math.max(0, Number(event.target.value) || 0)})
                    }
                    className="mt-1 min-h-[40px] w-full min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 font-mono text-xs tabular-nums"
                  />
                </div>
                <div className="min-w-0">
                  <label htmlFor="gig-fee" className="block text-[11px] text-[var(--text-muted)]">
                    {es ? 'Comisión de la app (%)' : 'Platform fee (%)'}
                  </label>
                  <input
                    id="gig-fee"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    max="80"
                    value={profile.gigInputs.platformFeePct}
                    onChange={(event) =>
                      onUpdateGigInputs({
                        platformFeePct: Math.max(0, Math.min(80, Number(event.target.value) || 0)),
                      })
                    }
                    className="mt-1 min-h-[40px] w-full min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 font-mono text-xs tabular-nums"
                  />
                </div>
                <div className="min-w-0">
                  <label htmlFor="gig-fuel" className="block text-[11px] text-[var(--text-muted)]">
                    {es ? 'Gasolina al mes' : 'Fuel per month'}
                  </label>
                  <input
                    id="gig-fuel"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    value={profile.gigInputs.fuelMonthly}
                    onChange={(event) =>
                      onUpdateGigInputs({fuelMonthly: Math.max(0, Number(event.target.value) || 0)})
                    }
                    className="mt-1 min-h-[40px] w-full min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 font-mono text-xs tabular-nums"
                  />
                </div>
                <div className="min-w-0">
                  <label htmlFor="gig-maint" className="block text-[11px] text-[var(--text-muted)]">
                    {es ? 'Mantenimiento' : 'Maintenance'}
                  </label>
                  <input
                    id="gig-maint"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    value={profile.gigInputs.maintenanceMonthly}
                    onChange={(event) =>
                      onUpdateGigInputs({
                        maintenanceMonthly: Math.max(0, Number(event.target.value) || 0),
                      })
                    }
                    className="mt-1 min-h-[40px] w-full min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 font-mono text-xs tabular-nums"
                  />
                </div>
              </div>
              <div className="mt-3 space-y-1 border-t border-[var(--border-hairline)] pt-3 text-xs">
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="text-[var(--text-secondary)]">
                    {es ? 'Ganancia limpia antes de impuestos' : 'Real net before taxes'}
                  </span>
                  <span className="font-mono font-bold tabular-nums text-[var(--accent-emerald)]">
                    {formatCurrency(gigNet.netBeforeTax, curr)} ({gigNet.realMarginPct.toFixed(0)}%)
                  </span>
                </div>
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="text-[var(--text-secondary)]">
                    {es
                      ? `Reserva sugerida para impuestos (${profile.businessTaxReserveRate}%)`
                      : `Suggested tax reserve (${profile.businessTaxReserveRate}%)`}
                  </span>
                  <span className="font-mono font-semibold tabular-nums">
                    {formatCurrency(summary.taxReserveRecommended, curr)}
                  </span>
                </div>
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="text-[var(--text-secondary)]">
                    {es ? 'Gastos del negocio registrados' : 'Recorded business expenses'}
                  </span>
                  <span className="font-mono font-semibold tabular-nums">
                    {formatCurrency(summary.businessExpenses, curr)}
                  </span>
                </div>
              </div>
            </div>
          </Disclosure>
        )}
      </div>
    </div>
  );
};
