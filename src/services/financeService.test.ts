import test from 'node:test';
import assert from 'node:assert/strict';
import type {Transaction} from '../types/finance';
import {
  computeBudgetSummary,
  computeGigNetEarnings,
  computeInvestmentLadder,
  computeWhatIfProjection,
  getDefaultBudgetPeriod,
  normalizeToMonthly,
  simulateDebtPayoff,
} from './financeService';
import {generateOfflineMentorResponse} from './mentorService';
import {PERSONA_PRESETS} from './personasData';

test('normalizeToMonthly handles quincenal, biweekly, monthly_12, and monthly_14', () => {
  assert.equal(normalizeToMonthly(500, 'quincenal'), 1000);
  assert.equal(Math.round(normalizeToMonthly(500, 'biweekly')), 1083);
  assert.equal(normalizeToMonthly(1000, 'monthly_12'), 1000);
  assert.equal(Math.round(normalizeToMonthly(1200, 'monthly_14')), 1400);
});

test('computeBudgetSummary computes housing_utilities, hybrid commute, and streaming rotation', () => {
  const ana = PERSONA_PRESETS[0].state;
  const summary = computeBudgetSummary(ana.profile, ana.transactions, ana.subscriptions);
  assert.equal(summary.monthlyIncome, 1360);
  assert.equal(summary.housingUtilities, 470);
  assert.equal(summary.essentialCommute, 66); // 24 Metro + 42 Weekend fuel
  assert.equal(summary.onDemandMobility, 46);
  assert.equal(summary.healthWellness, 48);
  assert.equal(summary.funFund, 55);
  assert.ok(summary.pausedSubscriptionsMonthly > 20);
  assert.equal(
    Math.round(summary.reclaimedSubscriptionsAnnual * 100) / 100,
    Math.round(summary.pausedSubscriptionsMonthly * 12 * 100) / 100,
  );
});

test('emergency coverage and runway stay null when essential expenses are missing', () => {
  const profile = {...PERSONA_PRESETS[0].state.profile, liquidSavings: 5000};
  const summary = computeBudgetSummary(profile, [], [], '2026-11');
  const ladder = computeInvestmentLadder(profile, [], 0);

  assert.equal(summary.emergencyMonthsCovered, null);
  assert.equal(summary.survivalRunwayWeeks, null);
  assert.equal(ladder.emergencyMonths, null);
  assert.equal(ladder.stages[1].unlocked, false);
  assert.equal(ladder.stages[2].unlocked, false);
  assert.equal(ladder.stages[3].unlocked, false);
});

test('emergency coverage distinguishes real zero savings from missing essentials and computes 5 months', () => {
  const tx: Transaction = {
    id: 'essential-expense',
    date: '2026-11-05',
    description: 'Essential expense',
    amount: 1000,
    type: 'expense',
    category: 'housing_utilities',
    wallet: 'personal',
  };
  const withSavings = {...PERSONA_PRESETS[0].state.profile, liquidSavings: 5000};
  const withZeroSavings = {...PERSONA_PRESETS[0].state.profile, liquidSavings: 0};

  assert.equal(computeBudgetSummary(withSavings, [tx], [], '2026-11').emergencyMonthsCovered, 5);
  assert.equal(computeInvestmentLadder(withSavings, [], 1000).emergencyMonths, 5);
  assert.equal(computeBudgetSummary(withZeroSavings, [tx], [], '2026-11').emergencyMonthsCovered, 0);
  assert.equal(computeBudgetSummary(withZeroSavings, [tx], [], '2026-11').survivalRunwayWeeks, 0);
});

test('getDefaultBudgetPeriod falls back to latest prior month when current month has no entries', () => {
  const transactions: Transaction[] = [
    {
      id: 'prior-month-expense',
      date: '2026-10-15',
      description: 'Prior month expense',
      amount: 100,
      type: 'expense',
      category: 'housing_utilities',
      wallet: 'personal',
    },
  ];

  assert.equal(getDefaultBudgetPeriod(transactions, '2026-12'), '2026-10');
});

test('extra income adds on top of base salary while salary transactions do not double-count', () => {
  const profile = {
    ...PERSONA_PRESETS[0].state.profile,
    mode: 'salaried' as const,
    payCycle: 'monthly_12' as const,
    incomePerCycle: 2000,
  };
  const extraTx: Transaction = {
    id: 'extra-freelance',
    date: '2026-11-10',
    description: 'Freelance project',
    amount: 500,
    type: 'income',
    incomeKind: 'extra',
    category: 'savings',
    wallet: 'personal',
    isRecurring: false,
  };
  const paycheckTx: Transaction = {
    id: 'salary-paycheck',
    date: '2026-11-15',
    description: 'Monthly salary',
    amount: 2000,
    type: 'income',
    incomeKind: 'salary',
    category: 'savings',
    wallet: 'personal',
  };
  const legacyIncomeTx: Transaction = {
    id: 'legacy-paycheck',
    date: '2026-11-20',
    description: 'Legacy income entry',
    amount: 2000,
    type: 'income',
    category: 'savings',
    wallet: 'personal',
  };

  assert.equal(computeBudgetSummary(profile, [extraTx], [], '2026-11').monthlyIncome, 2500);
  assert.equal(computeBudgetSummary(profile, [paycheckTx, extraTx], [], '2026-11').monthlyIncome, 2500);
  assert.equal(computeBudgetSummary(profile, [legacyIncomeTx], [], '2026-11').monthlyIncome, 2000);
  const launchpad = {...profile, mode: 'launchpad' as const};
  assert.equal(computeBudgetSummary(launchpad, [paycheckTx, extraTx], [], '2026-11').monthlyIncome, 2500);
});

test('computeGigNetEarnings deducts platform fees, fuel, and maintenance accurately', () => {
  const res = computeGigNetEarnings({
    grossMonthly: 2000,
    fuelMonthly: 300,
    maintenanceMonthly: 100,
    platformFeePct: 20,
  });
  assert.equal(res.platformFees, 400);
  assert.equal(res.operatingCosts, 400);
  assert.equal(res.netBeforeTax, 1200);
  assert.equal(res.realMarginPct, 60);
});

test('simulateDebtPayoff shows Avalanche saves more interest than Snowball and extra payments accelerate payoff', () => {
  const debts = [
    {id: 'd1', label: 'Small Low APR', category: 'personal_loan' as const, balance: 1000, apr: 8, minPayment: 40},
    {id: 'd2', label: 'Large High APR', category: 'credit_card' as const, balance: 3000, apr: 26, minPayment: 90},
  ];
  const avalanche = simulateDebtPayoff(debts, 120, 'avalanche');
  const snowball = simulateDebtPayoff(debts, 120, 'snowball');
  assert.ok(avalanche.interestSaved > 0);
  assert.ok(avalanche.monthsSaved > 0);
  assert.ok(avalanche.totalInterestPaid <= snowball.totalInterestPaid);
});

test('computeInvestmentLadder locks Stage 3 when high-APR debt remains and compares ETF fee drag', () => {
  const ana = PERSONA_PRESETS[0].state;
  const ladder = computeInvestmentLadder(ana.profile, ana.debts, 711, 200);
  assert.equal(ladder.currentStage, 1);
  assert.equal(ladder.stages[2].unlocked, false);
  assert.ok(ladder.feeDragSaved20Yr > 10000);
});

test('computeWhatIfProjection increases balance when micro-leaks and subscriptions are redirected', () => {
  const res = computeWhatIfProjection(1000, 100, 50, 60, 50, 20, 10, 7);
  assert.equal(res.series.length, 11);
  assert.ok(res.finalOptimized > res.finalBaseline);
  assert.ok(res.totalBoost > 10000);
});

test('generateOfflineMentorResponse resolves bank offer and informal glossary concepts offline', () => {
  const bankResp = generateOfflineMentorResponse({
    mode: 'bank_offer',
    region: 'es-PA',
    profileMode: 'salaried',
    question: 'Evaluate a 72-month car loan on a biweekly salary',
    anonymizedSummary: {
      monthlyIncome: 1360,
      monthlyEssentials: 711,
      monthlyLeaksAndSubs: 85,
      totalDebt: 1850,
      highestApr: 24,
      emergencyMonths: 1.6,
      currency: 'USD',
    },
  });
  assert.equal(bankResp.source, 'offline_deterministic');
  assert.ok(bankResp.mathHighlight.length > 10);

  const tandaResp = generateOfflineMentorResponse({
    mode: 'concept_teacher',
    region: 'es-419',
    profileMode: 'salaried',
    question: '¿Cómo funcionan las tandas y qué riesgo tienen?',
    anonymizedSummary: {
      monthlyIncome: 15000,
      monthlyEssentials: 9000,
      monthlyLeaksAndSubs: 800,
      totalDebt: 0,
      highestApr: 0,
      emergencyMonths: 2,
      currency: 'MXN',
    },
  });
  assert.ok(tandaResp.warningFlag && tandaResp.warningFlag.length > 10);
});
