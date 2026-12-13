import React from 'react';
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
  Sparkles,
  Square,
  Wallet,
} from 'lucide-react';
import type {
  AppState,
  GigInputs,
  PayCycle,
  ProfileMode,
} from '../types/finance';
import {
  computeBudgetSummary,
  computeGigNetEarnings,
  computeInvestmentLadder,
  getDefaultBudgetPeriod,
} from '../services/financeService';
import {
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

interface OverviewViewProps {
  state: AppState;
  onUpdateProfile: (patch: Partial<AppState['profile']>) => void;
  onUpdateGigInputs: (patch: Partial<GigInputs>) => void;
  onToggleLaunchpadMission: (id: string) => void;
  onOpenQuickLog: () => void;
  onOpenPayroll: () => void;
  onOpenTutor: () => void;
  onOpenTour: () => void;
  onNavigate: (tab: 'overview' | 'ledger' | 'simulator' | 'teacher' | 'hub' | 'about' | 'privacy') => void;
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
}) => {
  const {profile, transactions, debts, subscriptions, completedMicroMissions} = state;
  const lang = profile.language;
  const curr = profile.currency;
  const displayName = getProfileDisplayName(profile, lang);
  const displayRole = getRoleDisplayLabel(profile, lang);
  const summary = computeBudgetSummary(
    profile,
    transactions,
    subscriptions,
    getDefaultBudgetPeriod(transactions),
  );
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
                  : 'Fresh Start mode: your weekly safety runway'
                : lang === 'es'
                  ? 'Resumen de tu dinero y bienestar'
                  : 'Your cashflow & balanced buckets'}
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

      {/* ZERO-INCOME / FRESH START MODE VIEW */}
      {profile.mode === 'launchpad' ? (
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
              <p className="text-xs font-medium text-[var(--text-muted)]">
                {lang === 'es' ? 'Semanas de respaldo actuales' : 'Current safety runway'}
              </p>
              <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-[var(--accent-emerald)]">
                {summary.survivalRunwayWeeks.toFixed(1)}{' '}
                <span className="text-base font-medium text-[var(--text-secondary)]">
                  {lang === 'es' ? 'semanas' : 'weeks'}
                </span>
              </p>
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
                  <span className="rounded-md bg-[var(--accent-emerald-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-positive)]">
                    {summary.netMonthlyCashflow >= 0
                      ? lang === 'es'
                        ? 'Saldo positivo'
                        : 'Positive balance'
                      : lang === 'es'
                        ? 'Atención: saldo negativo'
                        : 'Alert: negative cashflow'}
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
                  {formatCurrency(summary.monthlyIncome, curr, true)}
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
                  {formatCurrency(summary.essentialsTotal, curr, true)}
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
                    {lang === 'es' ? 'Fugas + suscripciones' : 'Micro-leaks + active subs'}
                  </p>
                  <span className="shrink-0 text-[11px] font-semibold text-[var(--accent-terracotta)]">
                    {lang === 'es' ? 'Alerta' : 'Review'}
                  </span>
                </div>
                <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[var(--accent-terracotta)]">
                  {formatCurrency(summary.microLeaks + summary.activeSubscriptionsMonthly, curr, true)}
                </p>
              </div>
              <p className="mt-3 text-xs text-[var(--text-secondary)]">
                {summary.reclaimedSubscriptionsAnnual > 0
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
                    color: 'bg-[var(--text-primary)]',
                    note: lang === 'es' ? 'Base fija protegida' : 'Fixed core bills',
                  },
                  {
                    label: lang === 'es' ? 'Canasta básica / supermercado' : 'Groceries / essential food',
                    amount: summary.groceries,
                    color: 'bg-[var(--accent-emerald)]',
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
                    color: 'bg-[var(--accent-emerald)]',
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
                    color: 'bg-[var(--accent-emerald)]',
                    note: lang === 'es' ? 'Cuidado esencial' : 'Essential upkeep',
                  },
                  {
                    label: lang === 'es' ? 'Fondo de ocio sin culpa' : 'Guilt-free fun fund',
                    amount: summary.funFund,
                    color: 'bg-[var(--accent-ochre)]',
                    note: lang === 'es' ? 'Disfrute sostenible' : 'Sustainable leisure',
                  },
                  {
                    label: lang === 'es' ? 'Gastos hormiga + entregas + suscripciones' : 'Micro-leaks + delivery + subscriptions',
                    amount: summary.microLeaks + summary.onDemandMobility + summary.activeSubscriptionsMonthly,
                    color: 'bg-[var(--accent-terracotta)]',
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
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                        <div
                          className={`h-full rounded-full ${row.color}`}
                          style={{width: `${Math.max(pct > 0 ? 4 : 0, pct)}%`}}
                        />
                      </div>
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
                  <Sparkles className="h-4 w-4 text-[var(--accent-ochre)]" aria-hidden="true" />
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

              {summary.emergencyMonthsCovered < 1 && (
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
