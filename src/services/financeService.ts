import type {
  AnonymizedSummary,
  DebtAccount,
  GigInputs,
  PayCycle,
  ProfileMode,
  SubscriptionItem,
  Transaction,
  UserProfile,
} from '../types/finance';
import {getCountryPayrollPreset, getProfileCountryCode} from './payrollService';
import {getCurrentLocalPeriod} from './dateService';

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
  emergencyMonthsCovered: number;
  survivalRunwayWeeks: number;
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

  const txIncome = periodTransactions
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);

  const monthlyIncome = baseSalaryMonthly > 0 ? Math.max(baseSalaryMonthly, txIncome) : txIncome;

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

  const emergencyBaseline = Math.max(1, essentialsTotal + healthWellness * 0.5);
  const emergencyMonthsCovered = profile.liquidSavings / emergencyBaseline;
  const weeklyEssentials = Math.max(1, essentialsTotal / 4.33);
  const survivalRunwayWeeks = profile.liquidSavings / weeklyEssentials;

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
  emergencyMonths: number;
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

  const safeEssentials = Math.max(1, monthlyEssentials);
  const emergencyMonths = profile.liquidSavings / safeEssentials;

  const stage1Complete = highInterestDebtTotal < 50 && emergencyMonths >= 1;
  const stage2Complete = stage1Complete && emergencyMonths >= 3;
  const stage3Unlocked = stage2Complete && profile.mode !== 'launchpad';
  const stage4Unlocked = stage2Complete && emergencyMonths >= 6 && profile.mode !== 'senior' && profile.mode !== 'launchpad';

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
          ((highInterestDebtTotal < 50 ? 50 : 10) + Math.min(1, emergencyMonths) * 50),
        ),
      ),
      titleKey: 'stage1',
    },
    {
      stage: 2,
      unlocked: stage1Complete,
      isCurrent: currentStage === 2,
      progressPct: stage1Complete ? Math.min(100, Math.round((emergencyMonths / 3) * 100)) : 0,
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
): AnonymizedSummary {
  const summary = computeBudgetSummary(profile, transactions, subscriptions);
  const totalDebt = debts.reduce((sum, d) => sum + d.balance, 0);
  const highestApr = debts.reduce((max, d) => Math.max(max, d.apr), 0);
  return {
    monthlyIncome: Math.round(summary.monthlyIncome),
    monthlyEssentials: Math.round(summary.essentialsTotal),
    monthlyLeaksAndSubs: Math.round(summary.microLeaks + summary.activeSubscriptionsMonthly),
    totalDebt: Math.round(totalDebt),
    highestApr,
    emergencyMonths: Math.round(summary.emergencyMonthsCovered * 10) / 10,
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
