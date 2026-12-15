import type {AppState, CurrencyCode, LanguageCode, PayCycle, RegionCode} from '../types/finance';
import {computeBudgetSummary, getDefaultBudgetPeriod, normalizeToMonthly} from './financeService';
import {formatCurrency, PAY_CYCLE_LABELS, REGION_CONFIGS} from './i18nService';
import {getDateLocale} from './dateService';

export interface PaydayTransferStep {
  id: string;
  kind: 'essentials' | 'savings' | 'debt' | 'fun';
  label: string;
  detail: string;
  amount: number;
}

export interface PaydayTransferPlan {
  cycleLabel: string;
  incomePerCycle: number;
  isEmpty: boolean;
  steps: PaydayTransferStep[];
  disclaimer: string;
}

function safePositiveAmount(value: number): number {
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}

function roundAmount(value: number): number {
  return Math.round((safePositiveAmount(value) + Number.EPSILON) * 100) / 100;
}

function maskLongNumberGroups(value: string): string {
  return value.replace(/\d(?:[\s-]*\d){3,}/g, '••••').slice(0, 80).trim();
}

function monthlyToPayCycle(monthlyAmount: number, payCycle: PayCycle): number {
  const safeAmount = safePositiveAmount(monthlyAmount);
  switch (payCycle) {
    case 'monthly_14':
      return roundAmount(safeAmount / 1);
    default:
      return roundAmount(safeAmount / normalizeToMonthly(1, payCycle));
  }
}

function formatRate(rate: number, region: RegionCode, lang: LanguageCode): string {
  const safeRate = safePositiveAmount(rate);
  return new Intl.NumberFormat(getDateLocale(region, lang), {
    style: 'percent',
    maximumFractionDigits: 2,
  }).format(safeRate / 100);
}

export function buildPaydayTransferPlan(
  state: AppState,
  lang: LanguageCode,
): PaydayTransferPlan {
  const {profile} = state;
  const period = getDefaultBudgetPeriod(state.transactions);
  const summary = computeBudgetSummary(profile, state.transactions, state.subscriptions, period);
  const monthlyIncome = safePositiveAmount(summary.monthlyIncome);
  const configuredIncome = safePositiveAmount(profile.incomePerCycle);
  const incomePerCycle = roundAmount(
    configuredIncome > 0 ? configuredIncome : monthlyToPayCycle(monthlyIncome, profile.payCycle),
  );
  const cycleLabel = PAY_CYCLE_LABELS[profile.payCycle][lang];
  const isEmpty = monthlyIncome <= 0 && state.debts.length === 0;
  const disclaimer = lang === 'es'
    ? 'Guía educativa. Revisa cada monto y los mínimos antes de programar transferencias.'
    : 'Educational guide. Review each amount and minimum before scheduling transfers.';

  if (isEmpty) {
    return {cycleLabel, incomePerCycle, isEmpty: true, steps: [], disclaimer};
  }

  const steps: PaydayTransferStep[] = [];
  const essentialsAmount = monthlyToPayCycle(summary.essentialsTotal, profile.payCycle);
  const essentialsDetail = essentialsAmount > 0
    ? lang === 'es'
      ? `Cubre vivienda, alimentos básicos y transporte necesario. Monto por ciclo: ${formatCurrency(essentialsAmount, profile.currency)}.`
      : `Covers housing, basic food, and necessary transport. Amount per cycle: ${formatCurrency(essentialsAmount, profile.currency)}.`
    : lang === 'es'
      ? 'Aún no hay gastos esenciales registrados para este periodo.'
      : 'No essential expenses are recorded for this period yet.';
  steps.push({
    id: 'essentials',
    kind: 'essentials',
    label: lang === 'es' ? 'Reservar gastos esenciales' : 'Set aside essentials',
    detail: essentialsDetail,
    amount: essentialsAmount,
  });

  const savingsAmount = monthlyToPayCycle(summary.recordedSavings, profile.payCycle);
  if (savingsAmount > 0) {
    const savingsDetail = state.savingsGoals?.length
      ? lang === 'es'
        ? `Reparte el aporte entre tus metas. Monto por ciclo: ${formatCurrency(savingsAmount, profile.currency)}.`
        : `Split this amount across your goals. Amount per cycle: ${formatCurrency(savingsAmount, profile.currency)}.`
      : lang === 'es'
        ? `Repite el aporte de ahorro que ya registras. Monto por ciclo: ${formatCurrency(savingsAmount, profile.currency)}.`
        : `Repeat the savings amount you already record. Amount per cycle: ${formatCurrency(savingsAmount, profile.currency)}.`;
    steps.push({
      id: 'savings',
      kind: 'savings',
      label: lang === 'es' ? 'Apartar para ahorro y metas' : 'Set aside savings and goals',
      detail: savingsDetail,
      amount: savingsAmount,
    });
  }

  const activeDebts = state.debts.filter((debt) => safePositiveAmount(debt.balance) > 0);
  if (activeDebts.length > 0) {
    const minimumMonthlyTotal = roundAmount(
      activeDebts.reduce((total, debt) => total + safePositiveAmount(debt.minPayment), 0),
    );
    const debtAmount = monthlyToPayCycle(minimumMonthlyTotal, profile.payCycle);
    const highestRateDebt = [...activeDebts].sort((a, b) => {
      const aprDifference = safePositiveAmount(b.apr) - safePositiveAmount(a.apr);
      return aprDifference || a.id.localeCompare(b.id);
    })[0];
    const highestRateName = maskLongNumberGroups(
      highestRateDebt.localizedLabel?.[lang] ?? highestRateDebt.label,
    );
    const debtDetail = lang === 'es'
      ? `Mínimos sumados al mes: ${formatCurrency(minimumMonthlyTotal, profile.currency)}. Prioriza ${highestRateName} (${formatRate(highestRateDebt.apr, profile.region, lang)}).`
      : `Combined monthly minimums: ${formatCurrency(minimumMonthlyTotal, profile.currency)}. Prioritize ${highestRateName} (${formatRate(highestRateDebt.apr, profile.region, lang)}).`;
    steps.push({
      id: 'debt',
      kind: 'debt',
      label: lang === 'es' ? 'Abonar a tus deudas' : 'Pay toward your debts',
      detail: debtDetail,
      amount: debtAmount,
    });
  }

  const funAmount = monthlyToPayCycle(summary.funFund, profile.payCycle);
  if (funAmount > 0) {
    steps.push({
      id: 'fun',
      kind: 'fun',
      label: lang === 'es' ? 'Reservar para gustos' : 'Set aside for enjoyment',
      detail: lang === 'es'
        ? 'Usa como referencia el monto flexible que ya registras.'
        : 'Use your current flexible spending as a reference.',
      amount: funAmount,
    });
  }

  return {cycleLabel, incomePerCycle, isEmpty: false, steps, disclaimer};
}

export function formatPaydayTransferChecklist(
  plan: PaydayTransferPlan,
  currency: CurrencyCode,
  region: RegionCode,
  lang: LanguageCode,
): string {
  const regionLabel = REGION_CONFIGS[region].shortLabel[lang];
  const lines = [
    `FinMentor | ${regionLabel}`,
    `${lang === 'es' ? 'Ciclo de pago' : 'Pay cycle'}: ${plan.cycleLabel}`,
    `${lang === 'es' ? 'Ingreso por ciclo' : 'Income per cycle'}: ${formatCurrency(roundAmount(plan.incomePerCycle), currency)}`,
    '',
  ];

  for (const step of plan.steps) {
    lines.push(`${step.label}: ${formatCurrency(roundAmount(step.amount), currency)}`);
    lines.push(step.detail);
    lines.push('');
  }

  lines.push(plan.disclaimer);
  return lines.join('\n').trim();
}
