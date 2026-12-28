import type {
  AnonymizedSummary,
  CategoryEnvelope,
  CurrencyCode,
  DebtAccount,
  GigInputs,
  PayCycle,
  ProfileMode,
  SavingsGoal,
  SubscriptionItem,
  Transaction,
  UserProfile,
} from '../types/finance';
import {getCountryPayrollPreset, getProfileCountryCode, roundCents} from './payrollService';
import {getCurrentLocalPeriod, normalizeDateInput, normalizeDescriptionKey} from './dateService';

export function normalizeToMonthly(amount: number, payCycle: PayCycle): number {
  const safe = Number.isFinite(amount) ? Math.max(0, amount) : 0;
  switch (payCycle) {
    case 'quincenal':
      return safe * 2;
    case 'biweekly':
      return (safe * 26) / 12;
    case 'monthly_14':
      return (safe * 14) / 12;
    case 'monthly_12':
    default:
      return safe;
  }
}

export interface BudgetSummary {
  monthlyIncome: number;
  housingUtilities: number;
  groceries: number;
  essentialCommute: number;
  essentialsTotal: number;
  onDemandMobility: number;
  healthWellness: number;
  funFund: number;
  activeSubscriptionsMonthly: number;
  pausedSubscriptionsMonthly: number;
  reclaimedSubscriptionsAnnual: number;
  microLeaks: number;
  debtPayments: number;
  businessExpenses: number;
  taxReserveRecommended: number;
  recordedSavings: number;
  netMonthlyCashflow: number;
  groceryBenchmarkMonthly: number;
  groceryRatio: number;
  emergencyMonthsCovered: number | null;
  survivalRunwayWeeks: number | null;
}

export function getDefaultBudgetPeriod(
  transactions: Transaction[],
  currentPeriod = getCurrentLocalPeriod(),
): string {
  if (transactions.some((transaction) => transaction.date.startsWith(currentPeriod))) {
    return currentPeriod;
  }
  return transactions
    .map((transaction) => transaction.date.slice(0, 7))
    .filter((period) => /^\d{4}-\d{2}$/.test(period))
    .sort()
    .at(-1) ?? currentPeriod;
}

export function computeBudgetSummary(
  profile: UserProfile,
  transactions: Transaction[],
  subscriptions: SubscriptionItem[],
  period: string = getCurrentLocalPeriod(),
): BudgetSummary {
  const periodTransactions =
    period === 'all'
      ? transactions
      : transactions.filter((transaction) => transaction.date.startsWith(period));
  const baseSalaryMonthly =
    profile.mode === 'launchpad' ? 0 : normalizeToMonthly(profile.incomePerCycle, profile.payCycle);

  const salaryTxIncome = periodTransactions
    .filter((t) => t.type === 'income' && t.incomeKind !== 'extra')
    .reduce((sum, t) => sum + t.amount, 0);
  const extraTxIncome = periodTransactions
    .filter((t) => t.type === 'income' && t.incomeKind === 'extra')
    .reduce((sum, t) => sum + t.amount, 0);

  const baseIncome =
    baseSalaryMonthly > 0 ? Math.max(baseSalaryMonthly, salaryTxIncome) : salaryTxIncome;
  const monthlyIncome = baseIncome + extraTxIncome;

  const byCat = (cat: Transaction['category']) =>
    periodTransactions
      .filter((t) => t.type === 'expense' && t.category === cat)
      .reduce((sum, t) => sum + t.amount, 0);

  const housingUtilities = byCat('housing_utilities');
  const groceries = byCat('essentials_grocery');
  const essentialCommute = byCat('commute_essential');
  const onDemandMobility = byCat('commute_ondemand');
  const healthWellness = byCat('health_wellness');
  const funFund = byCat('fun_fund');
  const microLeaks = byCat('micro_leak');
  const debtPayments = byCat('debt_payment');
  const businessExpenses = byCat('business_expense');
  const recordedSavings = byCat('savings');

  const activeSubscriptionsMonthly = subscriptions
    .filter((s) => s.activeInRotation)
    .reduce((sum, s) => sum + s.monthlyCost, 0);
  const pausedSubscriptionsMonthly = subscriptions
    .filter((s) => !s.activeInRotation)
    .reduce((sum, s) => sum + s.monthlyCost, 0);

  const txSubscriptions = subscriptions.length === 0 ? byCat('subscriptions') : 0;
  const effectiveActiveSubs = activeSubscriptionsMonthly + txSubscriptions;

  const essentialsTotal = housingUtilities + groceries + essentialCommute;
  const totalOutflows =
    essentialsTotal +
    onDemandMobility +
    healthWellness +
    funFund +
    effectiveActiveSubs +
    microLeaks +
    debtPayments +
    businessExpenses;

  const taxReserveRecommended =
    profile.mode === 'freelancer'
      ? Math.max(0, (monthlyIncome - businessExpenses) * (profile.businessTaxReserveRate / 100))
      : 0;

  const countryPreset = getCountryPayrollPreset(getProfileCountryCode(profile));
  const groceryBenchmarkMonthly =
    countryPreset.groceryBenchmarkPerPersonMonthly * Math.max(1, profile.householdSize);
  const groceryRatio = groceryBenchmarkMonthly > 0 ? groceries / groceryBenchmarkMonthly : 1;

  const emergencyBaseline =
    essentialsTotal > 0 ? essentialsTotal + healthWellness * 0.5 : null;
  const emergencyMonthsCovered =
    emergencyBaseline === null ? null : profile.liquidSavings / emergencyBaseline;
  const weeklyEssentials = essentialsTotal > 0 ? essentialsTotal / 4.33 : null;
  const survivalRunwayWeeks =
    weeklyEssentials === null ? null : profile.liquidSavings / weeklyEssentials;

  return {
    monthlyIncome,
    housingUtilities,
    groceries,
    essentialCommute,
    essentialsTotal,
    onDemandMobility,
    healthWellness,
    funFund,
    activeSubscriptionsMonthly: effectiveActiveSubs,
    pausedSubscriptionsMonthly,
    reclaimedSubscriptionsAnnual: pausedSubscriptionsMonthly * 12,
    microLeaks,
    debtPayments,
    businessExpenses,
    taxReserveRecommended,
    recordedSavings,
    netMonthlyCashflow: monthlyIncome - totalOutflows - taxReserveRecommended,
    groceryBenchmarkMonthly,
    groceryRatio,
    emergencyMonthsCovered,
    survivalRunwayWeeks,
  };
}

export interface GigNetResult {
  grossMonthly: number;
  platformFees: number;
  operatingCosts: number;
  netBeforeTax: number;
  realMarginPct: number;
}

export function computeGigNetEarnings(inputs: GigInputs): GigNetResult {
  const gross = Math.max(0, inputs.grossMonthly);
  const platformFees = gross * (Math.max(0, Math.min(80, inputs.platformFeePct)) / 100);
  const operatingCosts = Math.max(0, inputs.fuelMonthly) + Math.max(0, inputs.maintenanceMonthly);
  const netBeforeTax = gross - platformFees - operatingCosts;
  const realMarginPct = gross > 0 ? (netBeforeTax / gross) * 100 : 0;
  return {
    grossMonthly: gross,
    platformFees,
    operatingCosts,
    netBeforeTax,
    realMarginPct,
  };
}

export interface DebtSimulationPoint {
  month: number;
  remainingBalance: number;
  baselineBalance: number;
}

export interface DebtSimulationResult {
  strategy: 'avalanche' | 'snowball';
  monthsToPayoff: number;
  totalInterestPaid: number;
  totalPaid: number;
  baselineMonths: number;
  baselineInterest: number;
  maxMonthsReached: boolean;
  unpaidBalanceAtCap: number;
  baselineMaxMonthsReached: boolean;
  baselineUnpaidBalanceAtCap: number;
  interestSaved: number;
  monthsSaved: number;
  timeline: DebtSimulationPoint[];
}

export type QuickLogPresetId =
  | 'transit'
  | 'coffee'
  | 'groceries'
  | 'utilities'
  | 'fuel'
  | 'fun';

export type QuickLogPresetAmounts = Record<QuickLogPresetId, number>;

const QUICK_LOG_PRESET_AMOUNTS: Record<CurrencyCode, QuickLogPresetAmounts> = {
  USD: {transit: 3.5, coffee: 4.5, groceries: 45, utilities: 35, fuel: 25, fun: 18},
  EUR: {transit: 2.5, coffee: 3.5, groceries: 40, utilities: 35, fuel: 25, fun: 18},
  GBP: {transit: 2.5, coffee: 3.5, groceries: 35, utilities: 30, fuel: 20, fun: 15},
  MXN: {transit: 25, coffee: 55, groceries: 750, utilities: 500, fuel: 450, fun: 300},
  COP: {
    transit: 3000,
    coffee: 6000,
    groceries: 120000,
    utilities: 90000,
    fuel: 70000,
    fun: 45000,
  },
  BRL: {transit: 5, coffee: 8, groceries: 180, utilities: 150, fuel: 130, fun: 80},
  ARS: {
    transit: 1500,
    coffee: 2500,
    groceries: 45000,
    utilities: 50000,
    fuel: 35000,
    fun: 20000,
  },
  UYU: {transit: 100, coffee: 180, groceries: 1500, utilities: 1800, fuel: 1800, fun: 800},
  CLP: {transit: 1200, coffee: 1800, groceries: 35000, utilities: 45000, fuel: 35000, fun: 18000},
  PEN: {transit: 3, coffee: 5, groceries: 150, utilities: 130, fuel: 100, fun: 65},
};

export function getQuickLogPresetAmounts(currency: CurrencyCode): QuickLogPresetAmounts {
  return {...QUICK_LOG_PRESET_AMOUNTS[currency]};
}

export interface DebtPaymentReconciliation {
  debts: DebtAccount[];
  transaction?: Transaction;
}

function isLinkedDebtPayment(
  transaction: Transaction | undefined,
): transaction is Transaction & {debtId: string} {
  return Boolean(
    transaction &&
      transaction.type === 'expense' &&
      transaction.category === 'debt_payment' &&
      typeof transaction.debtId === 'string' &&
    transaction.debtId.trim().length > 0,
  );
}

export function reconcileLinkedDebtPayment(
  debts: DebtAccount[],
  previousTransaction?: Transaction,
  nextTransaction?: Transaction,
): DebtPaymentReconciliation {
  const updatedDebts = debts.map((debt) => ({...debt}));

  if (isLinkedDebtPayment(previousTransaction)) {
    const applied = Number.isFinite(previousTransaction.debtPaymentApplied)
      ? Math.max(0, roundCents(previousTransaction.debtPaymentApplied ?? 0))
      : 0;
    const debt = updatedDebts.find((item) => item.id === previousTransaction.debtId);
    if (debt && applied > 0) {
      debt.balance = roundCents(Math.max(0, debt.balance) + applied);
    }
  }

  if (!nextTransaction) return {debts: updatedDebts};

  if (!isLinkedDebtPayment(nextTransaction)) {
    const {debtId: _debtId, debtPaymentApplied: _applied, ...unlinkedTransaction} =
      nextTransaction;
    return {debts: updatedDebts, transaction: unlinkedTransaction};
  }

  const debt = updatedDebts.find((item) => item.id === nextTransaction.debtId);
  const requestedAmount = Number.isFinite(nextTransaction.amount)
    ? Math.max(0, roundCents(nextTransaction.amount))
    : 0;
  const applied = debt
    ? roundCents(Math.min(requestedAmount, Math.max(0, debt.balance)))
    : 0;
  if (debt) debt.balance = roundCents(Math.max(0, debt.balance - applied));

  return {
    debts: updatedDebts,
    transaction: {...nextTransaction, debtPaymentApplied: applied},
  };
}

function runAmortization(
  debts: DebtAccount[],
  extraMonthly: number,
  strategy: 'avalanche' | 'snowball',
): {
  months: number;
  totalInterest: number;
  totalPaid: number;
  maxMonthsReached: boolean;
  unpaidBalanceAtCap: number;
  balancesByMonth: number[];
} {
  if (debts.length === 0) {
    return {
      months: 0,
      totalInterest: 0,
      totalPaid: 0,
      maxMonthsReached: false,
      unpaidBalanceAtCap: 0,
      balancesByMonth: [0],
    };
  }

  const working = debts.map((d) => ({
    ...d,
    balance: Math.max(0, d.balance),
    apr: Math.max(0, d.apr),
    minPayment: Math.max(1, d.minPayment),
  }));

  const maxMonths = 360;
  let month = 0;
  let totalInterest = 0;
  let totalPaid = 0;
  const balancesByMonth: number[] = [
    working.reduce((sum, item) => sum + item.balance, 0),
  ];

  while (month < maxMonths && working.some((d) => d.balance > 0.01)) {
    month += 1;
    // 1. Accrue monthly interest
    for (const d of working) {
      if (d.balance <= 0.01) continue;
      const monthlyInterest =
        Math.round((d.balance * (d.apr / 100 / 12) + Number.EPSILON) * 100) / 100;
      d.balance = Math.round((d.balance + monthlyInterest + Number.EPSILON) * 100) / 100;
      totalInterest = Math.round((totalInterest + monthlyInterest + Number.EPSILON) * 100) / 100;
    }

    // 2. Pay minimums first, accumulate freed minimums from paid-off debts + extraMonthly
    let pool = Math.max(0, extraMonthly);
    for (const d of working) {
      if (d.balance <= 0.01) {
        pool += d.minPayment;
        continue;
      }
      const pay = Math.min(d.balance, d.minPayment);
      d.balance = Math.round((d.balance - pay + Number.EPSILON) * 100) / 100;
      totalPaid = Math.round((totalPaid + pay + Number.EPSILON) * 100) / 100;
      if (d.balance < d.minPayment && pay < d.minPayment) {
        pool += d.minPayment - pay;
      }
    }

    // 3. Sort active debts by chosen strategy and apply snowball/avalanche pool
    const active = working
      .filter((d) => d.balance > 0.01)
      .sort((a, b) =>
        strategy === 'avalanche'
          ? b.apr - a.apr || a.balance - b.balance
          : a.balance - b.balance || b.apr - a.apr,
      );

    for (const d of active) {
      if (pool <= 0.01) break;
      const extraPay = Math.min(d.balance, pool);
      d.balance = Math.round((d.balance - extraPay + Number.EPSILON) * 100) / 100;
      totalPaid = Math.round((totalPaid + extraPay + Number.EPSILON) * 100) / 100;
      pool = Math.round((pool - extraPay + Number.EPSILON) * 100) / 100;
    }

    const totalRem = working.reduce((sum, item) => sum + Math.max(0, item.balance), 0);
    balancesByMonth.push(Math.round(totalRem * 100) / 100);
  }

  const unpaidBalanceAtCap = Math.round(
    working.reduce((sum, debt) => sum + Math.max(0, debt.balance), 0) * 100,
  ) / 100;
  const maxMonthsReached = working.some((debt) => debt.balance > 0.01);
  return {
    months: month,
    totalInterest,
    totalPaid,
    maxMonthsReached,
    unpaidBalanceAtCap: maxMonthsReached ? unpaidBalanceAtCap : 0,
    balancesByMonth,
  };
}

export function simulateDebtPayoff(
  debts: DebtAccount[],
  extraMonthlyPayment: number,
  strategy: 'avalanche' | 'snowball',
): DebtSimulationResult {
  const baseline = runAmortization(debts, 0, strategy);
  const accelerated = runAmortization(debts, Math.max(0, extraMonthlyPayment), strategy);

  const horizon = Math.max(baseline.balancesByMonth.length, accelerated.balancesByMonth.length);
  const timeline: DebtSimulationPoint[] = [];
  for (let m = 0; m < horizon; m += 1) {
    timeline.push({
      month: m,
      remainingBalance: accelerated.balancesByMonth[m] ?? 0,
      baselineBalance: baseline.balancesByMonth[m] ?? 0,
    });
  }

  return {
    strategy,
    monthsToPayoff: accelerated.months,
    totalInterestPaid: accelerated.totalInterest,
    totalPaid: accelerated.totalPaid,
    baselineMonths: baseline.months,
    baselineInterest: baseline.totalInterest,
    maxMonthsReached: accelerated.maxMonthsReached,
    unpaidBalanceAtCap: accelerated.unpaidBalanceAtCap,
    baselineMaxMonthsReached: baseline.maxMonthsReached,
    baselineUnpaidBalanceAtCap: baseline.unpaidBalanceAtCap,
    interestSaved: Math.max(0, Math.round((baseline.totalInterest - accelerated.totalInterest) * 100) / 100),
    monthsSaved: Math.max(0, baseline.months - accelerated.months),
    timeline,
  };
}

export interface InvestmentLadderStage {
  stage: 1 | 2 | 3 | 4;
  unlocked: boolean;
  isCurrent: boolean;
  progressPct: number;
  titleKey: string;
}

export interface InvestmentLadderResult {
  currentStage: 1 | 2 | 3 | 4;
  stages: InvestmentLadderStage[];
  highInterestDebtTotal: number;
  emergencyMonths: number | null;
  recommendedEquityPct: number;
  recommendedFixedIncomePct: number;
  etfLowFee20Yr: number;
  bankHighFee20Yr: number;
  feeDragSaved20Yr: number;
  btcSatelliteMaxAmount: number;
  btcStressTestLoss50Pct: number;
}

export function computeInvestmentLadder(
  profile: UserProfile,
  debts: DebtAccount[],
  monthlyEssentials: number,
  monthlyInvestableSample = 200,
): InvestmentLadderResult {
  const highInterestDebtTotal = debts
    .filter((d) => d.apr >= 12 && d.balance > 0)
    .reduce((sum, d) => sum + d.balance, 0);

  const emergencyMonths =
    Number.isFinite(monthlyEssentials) && monthlyEssentials > 0
      ? profile.liquidSavings / monthlyEssentials
      : null;

  const stage1Complete =
    highInterestDebtTotal < 50 && emergencyMonths !== null && emergencyMonths >= 1;
  const stage2Complete =
    stage1Complete && emergencyMonths !== null && emergencyMonths >= 3;
  const stage3Unlocked = stage2Complete && profile.mode !== 'launchpad';
  const stage4Unlocked =
    stage2Complete &&
    emergencyMonths !== null &&
    emergencyMonths >= 6 &&
    profile.mode !== 'senior' &&
    profile.mode !== 'launchpad';

  let currentStage: 1 | 2 | 3 | 4 = 1;
  if (stage1Complete && !stage2Complete) currentStage = 2;
  else if (stage3Unlocked && !stage4Unlocked) currentStage = 3;
  else if (stage4Unlocked) currentStage = 4;

  const stages: InvestmentLadderStage[] = [
    {
      stage: 1,
      unlocked: true,
      isCurrent: currentStage === 1,
      progressPct: Math.min(
        100,
        Math.round(
          ((highInterestDebtTotal < 50 ? 50 : 10) + Math.min(1, emergencyMonths ?? 0) * 50),
        ),
      ),
      titleKey: 'stage1',
    },
    {
      stage: 2,
      unlocked: stage1Complete,
      isCurrent: currentStage === 2,
      progressPct:
        stage1Complete && emergencyMonths !== null
          ? Math.min(100, Math.round((emergencyMonths / 3) * 100))
          : 0,
      titleKey: 'stage2',
    },
    {
      stage: 3,
      unlocked: stage3Unlocked,
      isCurrent: currentStage === 3,
      progressPct: stage3Unlocked ? 100 : 0,
      titleKey: 'stage3',
    },
    {
      stage: 4,
      unlocked: stage4Unlocked,
      isCurrent: currentStage === 4,
      progressPct: stage4Unlocked ? 100 : 0,
      titleKey: 'stage4',
    },
  ];

  // Age & mode-calibrated stock/bond guideline (educational only)
  const rawEquity =
    profile.mode === 'senior'
      ? Math.max(20, Math.min(45, 100 - profile.age))
      : Math.max(40, Math.min(85, 110 - profile.age));
  const recommendedEquityPct = rawEquity;
  const recommendedFixedIncomePct = 100 - rawEquity;

  // 20-year fee drag comparison: 0.05% index ETF vs 2.0% retail bank fund assuming 8% gross return
  const futureValue = (monthlyContribution: number, annualRate: number, years: number) => {
    const r = annualRate / 12;
    const n = years * 12;
    if (r === 0) return monthlyContribution * n;
    return monthlyContribution * ((Math.pow(1 + r, n) - 1) / r);
  };

  const etfLowFee20Yr = Math.round(futureValue(monthlyInvestableSample, 0.08 - 0.0005, 20));
  const bankHighFee20Yr = Math.round(futureValue(monthlyInvestableSample, 0.08 - 0.02, 20));
  const feeDragSaved20Yr = Math.max(0, etfLowFee20Yr - bankHighFee20Yr);

  const btcSatelliteMaxAmount = Math.round(profile.liquidSavings * 0.05);
  const btcStressTestLoss50Pct = Math.round(btcSatelliteMaxAmount * 0.5);

  return {
    currentStage,
    stages,
    highInterestDebtTotal,
    emergencyMonths,
    recommendedEquityPct,
    recommendedFixedIncomePct,
    etfLowFee20Yr,
    bankHighFee20Yr,
    feeDragSaved20Yr,
    btcSatelliteMaxAmount,
    btcStressTestLoss50Pct,
  };
}

export interface WhatIfPoint {
  year: number;
  baseline: number;
  optimized: number;
}

export function computeWhatIfProjection(
  startingSavings: number,
  monthlyBaseSavings: number,
  extraMonthlySavings: number,
  microLeaksMonthly: number,
  leakCutPct: number,
  reclaimedSubsMonthly: number,
  years: number,
  annualReturnPct = 6.5,
): {series: WhatIfPoint[]; finalBaseline: number; finalOptimized: number; totalBoost: number} {
  const safeBase = Math.max(0, monthlyBaseSavings);
  const leakSaved = Math.max(0, microLeaksMonthly) * (Math.max(0, Math.min(100, leakCutPct)) / 100);
  const totalMonthlyOptimized = safeBase + Math.max(0, extraMonthlySavings) + leakSaved + Math.max(0, reclaimedSubsMonthly);

  const r = Math.max(0, annualReturnPct) / 100 / 12;
  let baseBal = Math.max(0, startingSavings);
  let optBal = Math.max(0, startingSavings);
  const series: WhatIfPoint[] = [{year: 0, baseline: Math.round(baseBal), optimized: Math.round(optBal)}];

  for (let y = 1; y <= years; y += 1) {
    for (let m = 0; m < 12; m += 1) {
      baseBal = baseBal * (1 + r) + safeBase;
      optBal = optBal * (1 + r) + totalMonthlyOptimized;
    }
    series.push({
      year: y,
      baseline: Math.round(baseBal),
      optimized: Math.round(optBal),
    });
  }

  return {
    series,
    finalBaseline: series[series.length - 1].baseline,
    finalOptimized: series[series.length - 1].optimized,
    totalBoost: series[series.length - 1].optimized - series[series.length - 1].baseline,
  };
}

export function buildAnonymizedSummary(
  profile: UserProfile,
  transactions: Transaction[],
  debts: DebtAccount[],
  subscriptions: SubscriptionItem[],
  period?: string,
): AnonymizedSummary {
  const summary = computeBudgetSummary(profile, transactions, subscriptions, period);
  const totalDebt = debts.reduce((sum, d) => sum + d.balance, 0);
  const highestApr = debts.reduce((max, d) => Math.max(max, d.apr), 0);
  return {
    monthlyIncome: Math.round(summary.monthlyIncome),
    monthlyEssentials: Math.round(summary.essentialsTotal),
    monthlyLeaksAndSubs: Math.round(summary.microLeaks + summary.activeSubscriptionsMonthly),
    totalDebt: Math.round(totalDebt),
    highestApr,
    emergencyMonths:
      summary.emergencyMonthsCovered === null
        ? null
        : Math.round(summary.emergencyMonthsCovered * 10) / 10,
    currency: profile.currency,
  };
}

export function getModeLabel(mode: ProfileMode, lang: 'es' | 'en'): string {
  const map: Record<ProfileMode, {es: string; en: string}> = {
    salaried: {es: 'Asalariado', en: 'Salaried'},
    household: {es: 'Hogar / Familia', en: 'Household'},
    student: {es: 'Estudiante', en: 'Student'},
    senior: {es: 'Adulto mayor', en: 'Older adult'},
    freelancer: {es: 'Independiente / Negocio', en: 'Freelancer / Small Biz'},
    launchpad: {es: 'Sin ingresos / Reimpulso', en: 'Zero-Income / Fresh Start'},
  };
  return map[mode][lang];
}

export interface EnvelopeAlert extends CategoryEnvelope {
  spent: number;
  remaining: number;
  pctUsed: number;
  alertLevel: 'ok' | 'warning_80' | 'exceeded_100';
}

export function computeEnvelopeAlerts(
  transactions: Transaction[],
  envelopes: CategoryEnvelope[],
  period: string,
): EnvelopeAlert[] {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) return [];

  return envelopes.map((envelope) => {
    const spent = roundCents(
      transactions
        .filter((transaction) => {
          if (transaction.type !== 'expense' || transaction.category !== envelope.category) {
            return false;
          }
          return normalizeDateInput(transaction.date)?.slice(0, 7) === period;
        })
        .reduce(
          (sum, transaction) =>
            sum + (Number.isFinite(transaction.amount) ? Math.abs(transaction.amount) : 0),
          0,
        ),
    );
    const limit = Number.isFinite(envelope.monthlyLimit)
      ? Math.max(0, roundCents(envelope.monthlyLimit))
      : 0;
    const remaining = roundCents(Math.max(0, limit - spent));
    const rawPctUsed =
      limit > 0 ? (spent / limit) * 100 : spent > 0 ? Number.POSITIVE_INFINITY : 0;
    const pctUsed = Number.isFinite(rawPctUsed) ? Math.round(rawPctUsed * 100) / 100 : 100;

    return {
      ...envelope,
      spent,
      remaining,
      pctUsed,
      alertLevel:
        rawPctUsed >= 100 ? 'exceeded_100' : rawPctUsed >= 80 ? 'warning_80' : 'ok',
    };
  });
}

export interface SavingsGoalProgress {
  pctComplete: number;
  remaining: number;
  completed: boolean;
}

export function computeSavingsGoalProgress(goal: SavingsGoal): SavingsGoalProgress {
  const targetAmount = Number.isFinite(goal.targetAmount) ? Math.max(0, goal.targetAmount) : 0;
  const currentAmount = Number.isFinite(goal.currentAmount) ? Math.max(0, goal.currentAmount) : 0;
  return {
    pctComplete:
      targetAmount > 0
        ? Math.min(100, Math.round((currentAmount / targetAmount) * 1000) / 10)
        : 0,
    remaining: roundCents(Math.max(0, targetAmount - currentAmount)),
    completed: currentAmount >= targetAmount,
  };
}

export interface RecurringCandidate {
  key: string;
  description: string;
  category: Transaction['category'];
  estimatedMonthlyAmount: number;
  occurrences: number;
  lastDate: string;
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[middle - 1] + sorted[middle]) / 2
    : sorted[middle];
}

export function detectRecurringCandidates(
  transactions: Transaction[],
  existingSubscriptions: SubscriptionItem[],
  dismissedKeys: string[],
): RecurringCandidate[] {
  const trackedNames = new Set(
    existingSubscriptions.map((subscription) => normalizeDescriptionKey(subscription.name)),
  );
  const dismissed = new Set(dismissedKeys.map((key) => key.trim().toLowerCase()));
  const groups = new Map<
    string,
    {description: string; category: Transaction['category']; byDate: Map<string, number[]>}
  >();

  for (const transaction of transactions) {
    if (
      transaction.type !== 'expense' ||
      transaction.category !== 'subscriptions' ||
      !Number.isFinite(transaction.amount) ||
      transaction.amount <= 0
    ) {
      continue;
    }
    const date = normalizeDateInput(transaction.date);
    const normalizedDescription = normalizeDescriptionKey(transaction.description);
    if (!date || !normalizedDescription || trackedNames.has(normalizedDescription)) continue;

    const key = `${normalizedDescription}|${transaction.category}`;
    if (dismissed.has(key)) continue;
    let group = groups.get(key);
    if (!group) {
      group = {
        description: transaction.description.trim().replace(/\s+/g, ' '),
        category: transaction.category,
        byDate: new Map(),
      };
      groups.set(key, group);
    } else {
      const description = transaction.description.trim().replace(/\s+/g, ' ');
      if (description < group.description) group.description = description;
    }
    const amounts = group.byDate.get(date) ?? [];
    amounts.push(transaction.amount);
    group.byDate.set(date, amounts);
  }

  return Array.from(groups, ([key, group]) => {
    const datedAmounts = Array.from(group.byDate, ([date, amounts]) => ({
      date,
      amount: median(amounts),
    })).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    if (datedAmounts.length < 2) return null;

    const typicalAmount = median(datedAmounts.map(({amount}) => amount));
    const isConsistent = datedAmounts.every(({amount}) =>
      typicalAmount === 0
        ? amount === 0
        : Math.abs(amount - typicalAmount) <= typicalAmount * 0.15,
    );
    if (!isConsistent) return null;

    return {
      key,
      description: group.description,
      category: group.category,
      estimatedMonthlyAmount: roundCents(typicalAmount),
      occurrences: datedAmounts.length,
      lastDate: datedAmounts[datedAmounts.length - 1].date,
    };
  })
    .filter((candidate): candidate is RecurringCandidate => candidate !== null)
    .sort(
      (a, b) =>
        (a.description < b.description ? -1 : a.description > b.description ? 1 : 0) ||
        (a.category < b.category ? -1 : a.category > b.category ? 1 : 0) ||
        (a.key < b.key ? -1 : a.key > b.key ? 1 : 0),
    );
}
