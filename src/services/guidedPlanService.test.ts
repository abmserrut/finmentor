import {describe, it} from 'node:test';
import assert from 'node:assert/strict';
import type {AppState, DebtAccount, Transaction} from '../types/finance';
import {
  applyGuidedPlanToState,
  buildGuidedBillsAnswer,
  buildGuidedPlanSummary,
  calculateGuidedPlanTotals,
  GUIDED_PLAN_GOALS,
  parseGuidedAmount,
  type GuidedPlanAnswers,
} from './guidedPlanService';
import {PERSONA_PRESETS} from './personasData';
import {
  buildPayrollSettings,
  getDefaultPayrollConfigForCountry,
  roundCents,
} from './payrollService';

function baseState(): AppState {
  return structuredClone(PERSONA_PRESETS[0].state);
}

function baseAnswers(overrides: Partial<GuidedPlanAnswers> = {}): GuidedPlanAnswers {
  return {
    goal: 'organize_budget',
    income: null,
    bills: null,
    debts: null,
    savings: null,
    ...overrides,
  };
}

describe('guidedPlanService: input parsing and goals', () => {
  it('keeps explicit zero separate from blank or invalid input', () => {
    assert.equal(parseGuidedAmount(''), null);
    assert.equal(parseGuidedAmount('   '), null);
    assert.equal(parseGuidedAmount('abc'), null);
    assert.equal(parseGuidedAmount('-50'), null);
    assert.equal(parseGuidedAmount('0'), 0);
    assert.equal(parseGuidedAmount('$0.00'), 0);
    assert.equal(parseGuidedAmount('1,250.75'), 1250.75);
    assert.equal(parseGuidedAmount('12,50'), 12.5);
  });

  it('returns null for a fully skipped bills step but keeps partial entries', () => {
    assert.equal(buildGuidedBillsAnswer({}), null);
    assert.equal(
      buildGuidedBillsAnswer({rent: null, food: null, utilities: null, commute: null}),
      null,
    );
    assert.deepEqual(
      buildGuidedBillsAnswer({rent: 600, food: null, utilities: 0, commute: null}),
      {rent: 600, food: null, utilities: 0, commute: null},
    );
  });

  it('exposes the four bilingual quick goals', () => {
    assert.equal(GUIDED_PLAN_GOALS.length, 4);
    assert.equal(GUIDED_PLAN_GOALS[0].label.en, 'Organize my monthly budget');
    assert.equal(GUIDED_PLAN_GOALS[0].label.es, 'Organizar mi presupuesto');
    assert.equal(GUIDED_PLAN_GOALS[1].label.en, 'Lower my debt');
    assert.equal(GUIDED_PLAN_GOALS[1].label.es, 'Bajar mis deudas');
    assert.equal(GUIDED_PLAN_GOALS[2].label.en, 'Build a safety cushion');
    assert.equal(GUIDED_PLAN_GOALS[2].label.es, 'Armar un colchón de ahorro');
    assert.equal(GUIDED_PLAN_GOALS[3].label.en, 'Understand an expense or goal');
    assert.equal(GUIDED_PLAN_GOALS[3].label.es, 'Entender un gasto o meta');
  });
});

describe('guidedPlanService: plain-language summary calculation', () => {
  it('estimates left over money from income, essentials, and debt minimums', () => {
    const answers = baseAnswers({
      income: {amountPerCycle: 1000, payCycle: 'monthly_12'},
      bills: {rent: 400, food: 200, utilities: 100, commute: 50},
      debts: {kind: 'value', totalBalance: 5000, monthlyMinimum: 150},
      savings: 0,
    });
    const summary = buildGuidedPlanSummary(answers, {lang: 'en', currency: 'USD'});

    assert.equal(summary.monthlyIncome, 1000);
    assert.equal(summary.monthlyBills, 750);
    assert.equal(summary.monthlyDebtMinimum, 150);
    assert.equal(summary.estimatedLeftOver, 100);
    assert.equal(summary.estimateStatus, 'left_over');
    assert.match(summary.takeaway, /100\.00/);
    assert.match(summary.takeaway, /left over/i);
    assert.match(summary.nextStep, /100\.00/);
    assert.ok(summary.lines.every((line) => line.provided));
    assert.equal(
      summary.lines.find((line) => line.id === 'savings')?.value,
      '$0.00',
    );
    assert.ok(!summary.lines.some((line) => line.value.includes('Not provided')));
  });

  it('reports a plain shortfall when essentials and minimums exceed income', () => {
    const answers = baseAnswers({
      income: {amountPerCycle: 680, payCycle: 'quincenal'},
      bills: {rent: 600, food: 300, utilities: 100, commute: 100},
      debts: {kind: 'value', totalBalance: 2000, monthlyMinimum: 300},
      savings: 250,
    });
    const summary = buildGuidedPlanSummary(answers, {lang: 'es', currency: 'USD'});

    assert.equal(summary.monthlyIncome, 1360);
    assert.equal(summary.monthlyBills, 1100);
    assert.equal(summary.estimatedLeftOver, -40);
    assert.equal(summary.estimateStatus, 'shortfall');
    assert.match(summary.takeaway, /40\.00/);
    assert.match(summary.takeaway, /faltar/i);
    assert.match(summary.nextStep, /40\.00/);
  });

  it('uses honest not provided labels for skipped fields and unavailable estimate', () => {
    const answers = baseAnswers({
      goal: 'lower_debt',
      income: null,
      bills: null,
      debts: null,
      savings: null,
    });
    const summaryEn = buildGuidedPlanSummary(answers, {lang: 'en', currency: 'USD'});
    const summaryEs = buildGuidedPlanSummary(answers, {lang: 'es', currency: 'USD'});

    assert.equal(summaryEn.estimatedLeftOver, null);
    assert.equal(summaryEn.estimateStatus, 'unavailable');
    assert.equal(summaryEn.lines.length, 4);
    assert.ok(summaryEn.lines.every((line) => !line.provided));
    assert.ok(summaryEn.lines.every((line) => line.value === 'Not provided'));
    assert.match(summaryEn.takeaway, /estimate what is left over/i);
    assert.match(summaryEn.nextStep, /debt/i);

    assert.ok(summaryEs.lines.every((line) => line.value === 'No indicado'));
    assert.match(summaryEs.takeaway, /estimar/i);
    assert.ok(!/[\u2013\u2014]/.test(JSON.stringify(summaryEs)));
  });

  it('distinguishes explicit zero savings from skipped savings in totals and labels', () => {
    const base = {
      income: {amountPerCycle: 1000, payCycle: 'monthly_12' as const},
      bills: {rent: 500, food: null, utilities: null, commute: null},
      debts: {kind: 'none' as const},
    };
    const explicitZero = buildGuidedPlanSummary(
      {...baseAnswers(base), savings: 0},
      {lang: 'en', currency: 'USD'},
    );
    const skipped = buildGuidedPlanSummary(
      {...baseAnswers(base), debts: null, savings: null},
      {lang: 'en', currency: 'USD'},
    );

    assert.equal(explicitZero.lines.find((line) => line.id === 'savings')?.provided, true);
    assert.equal(explicitZero.lines.find((line) => line.id === 'savings')?.value, '$0.00');
    assert.equal(skipped.lines.find((line) => line.id === 'savings')?.provided, false);
    assert.equal(skipped.lines.find((line) => line.id === 'savings')?.value, 'Not provided');
    assert.equal(skipped.estimatedLeftOver, 500);
    assert.match(skipped.debtNote ?? '', /not included/i);
  });

  it('calculates totals independently of language and currency formatting', () => {
    const totals = calculateGuidedPlanTotals(
      baseAnswers({
        income: {amountPerCycle: 500, payCycle: 'biweekly'},
        bills: {rent: 300, food: null, utilities: 100, commute: null},
        debts: {kind: 'none'},
      }),
    );
    assert.equal(totals.monthlyIncome, roundCents((500 * 26) / 12));
    assert.equal(totals.monthlyBills, 400);
    assert.equal(totals.monthlyDebtMinimum, 0);
    assert.equal(totals.estimatedLeftOver, roundCents((500 * 26) / 12 - 400));
  });
});

describe('guidedPlanService: saving only explicit answers', () => {
  it('preserves every existing non-empty value when all steps are skipped', () => {
    const before = baseState();
    const after = applyGuidedPlanToState(
      before,
      baseAnswers(),
      {today: '2026-12-28', nowIso: '2026-12-28T12:00:00.000Z'},
    );

    assert.equal(after.profile.incomePerCycle, before.profile.incomePerCycle);
    assert.equal(after.profile.payCycle, before.profile.payCycle);
    assert.equal(after.profile.liquidSavings, before.profile.liquidSavings);
    assert.deepEqual(after.profile.payroll, before.profile.payroll);
    assert.deepEqual(after.debts, before.debts);
    assert.deepEqual(after.transactions, before.transactions);
    assert.equal(after.profile.currency, before.profile.currency);
  });

  it('writes explicit zero savings and clears debts only when no debt is chosen', () => {
    const before = baseState();
    before.debts = [
      {
        id: 'existing-debt',
        label: 'Card',
        category: 'credit_card',
        balance: 1200,
        apr: 24,
        minPayment: 60,
      },
    ];

    const zeroSavings = applyGuidedPlanToState(
      before,
      baseAnswers({savings: 0}),
      {today: '2026-12-28'},
    );
    assert.equal(zeroSavings.profile.liquidSavings, 0);
    assert.deepEqual(zeroSavings.debts, before.debts);

    const skippedSavings = applyGuidedPlanToState(
      before,
      baseAnswers({savings: null}),
      {today: '2026-12-28'},
    );
    assert.equal(skippedSavings.profile.liquidSavings, before.profile.liquidSavings);
    assert.deepEqual(skippedSavings.debts, before.debts);

    const noDebt = applyGuidedPlanToState(
      before,
      baseAnswers({debts: {kind: 'none'}}),
      {today: '2026-12-28'},
    );
    assert.equal(noDebt.profile.liquidSavings, before.profile.liquidSavings);
    assert.deepEqual(noDebt.debts, []);
  });

  it('writes income and pay frequency while rebuilding existing payroll as net pay', () => {
    const before = baseState();
    before.profile.payroll = buildPayrollSettings(
      before.profile.incomePerCycle,
      'net',
      before.profile.payCycle,
      getDefaultPayrollConfigForCountry('PA'),
    ).settings;

    const after = applyGuidedPlanToState(
      before,
      baseAnswers({
        income: {amountPerCycle: 850, payCycle: 'quincenal'},
      }),
      {today: '2026-12-28'},
    );

    assert.equal(after.profile.incomePerCycle, 850);
    assert.equal(after.profile.payCycle, 'quincenal');
    assert.equal(after.profile.payroll?.netPerCycle, 850);
    assert.equal(after.profile.payroll?.inputMode, 'net');
    assert.equal(after.profile.liquidSavings, before.profile.liquidSavings);
  });

  it('writes explicit debt balances and preserves existing debt details when available', () => {
    const before = baseState();
    const existingDebt: DebtAccount = {
      id: 'existing-debt',
      label: 'Store card',
      localizedLabel: {es: 'Tarjeta', en: 'Store card'},
      category: 'credit_card',
      balance: 2000,
      apr: 22,
      minPayment: 75,
    };
    before.debts = [existingDebt];

    const after = applyGuidedPlanToState(
      before,
      baseAnswers({
        debts: {
          kind: 'value',
          totalBalance: 1800,
          monthlyMinimum: 90,
        },
      }),
      {today: '2026-12-28'},
    );

    assert.equal(after.debts.length, 1);
    assert.equal(after.debts[0].id, 'existing-debt');
    assert.equal(after.debts[0].label, 'Store card');
    assert.equal(after.debts[0].category, 'credit_card');
    assert.equal(after.debts[0].apr, 22);
    assert.equal(after.debts[0].balance, 1800);
    assert.equal(after.debts[0].minPayment, 90);

    const noExistingDebtState = {...before, debts: []};
    const created = applyGuidedPlanToState(
      noExistingDebtState,
      baseAnswers({
        debts: {
          kind: 'value',
          totalBalance: 1800,
          monthlyMinimum: 90,
        },
      }),
      {today: '2026-12-28'},
    );
    assert.equal(created.debts.length, 1);
    assert.equal(created.debts[0].id, 'guided_debt_2026-12');
    assert.equal(created.debts[0].balance, 1800);
    assert.equal(created.debts[0].minPayment, 90);

    const minPreserved = applyGuidedPlanToState(
      before,
      baseAnswers({
        debts: {
          kind: 'value',
          totalBalance: 1800,
          monthlyMinimum: null,
        },
      }),
      {today: '2026-12-28'},
    );
    assert.equal(minPreserved.debts[0].balance, 1800);
    assert.equal(minPreserved.debts[0].minPayment, 75);
  });

  it('saves explicit essential bills without duplicating current-period rows on repeat saves', () => {
    const before = baseState();
    const groceryBefore = before.transactions.find(
      (transaction) => transaction.category === 'essentials_grocery',
    );
    const answers = baseAnswers({
      bills: {rent: 520, food: null, utilities: 130, commute: 40},
    });

    const first = applyGuidedPlanToState(before, answers, {
      today: '2026-12-28',
      nowIso: '2026-12-28T12:00:00.000Z',
    });
    const second = applyGuidedPlanToState(first, answers, {
      today: '2026-12-28',
      nowIso: '2026-12-28T12:05:00.000Z',
    });

    const housingRows = (state: AppState) =>
      state.transactions.filter(
        (transaction) =>
          transaction.category === 'housing_utilities' &&
          transaction.date.startsWith('2026-12'),
      );
    const groceryRows = (state: AppState) =>
      state.transactions.filter(
        (transaction) =>
          transaction.category === 'essentials_grocery' &&
          transaction.date.startsWith('2026-12'),
      );
    const commuteRows = (state: AppState) =>
      state.transactions.filter(
        (transaction) =>
          transaction.category === 'commute_essential' &&
          transaction.date.startsWith('2026-12'),
      );

    assert.equal(housingRows(first).length, 1);
    assert.equal(housingRows(first)[0].amount, 650);
    assert.equal(housingRows(first)[0].id, 'guided_housing_utilities_2026-12');
    assert.equal(commuteRows(first).length, 1);
    assert.equal(commuteRows(first)[0].amount, 40);
    assert.equal(groceryRows(first).length, groceryRows(before).length);
    assert.deepEqual(
      groceryRows(first).map((transaction) => transaction.id),
      groceryRows(before).map((transaction) => transaction.id),
    );
    assert.deepEqual(groceryRows(first), groceryRows(before));
    assert.equal(
      first.transactions.some((transaction) => transaction.id === groceryBefore?.id),
      true,
    );

    assert.equal(second.transactions.length, first.transactions.length);
    assert.deepEqual(housingRows(second), housingRows(first));
    assert.deepEqual(commuteRows(second), commuteRows(first));
    assert.deepEqual(groceryRows(second), groceryRows(first));
  });

  it('preserves existing essential bill rows when bills are skipped and removes them on explicit zero', () => {
    const before = baseState();
    const skipped = applyGuidedPlanToState(
      before,
      baseAnswers({bills: null}),
      {today: '2026-12-28'},
    );
    assert.deepEqual(skipped.transactions, before.transactions);

    const explicitZero = applyGuidedPlanToState(
      before,
      baseAnswers({
        bills: {rent: 0, food: null, utilities: 0, commute: null},
      }),
      {today: '2026-12-28'},
    );
    const housingCurrent = explicitZero.transactions.filter(
      (transaction) =>
        transaction.category === 'housing_utilities' &&
        transaction.date.startsWith('2026-12'),
    );
    assert.equal(housingCurrent.length, 0);
    const groceryCurrent = explicitZero.transactions.filter(
      (transaction) => (transaction as Transaction).category === 'essentials_grocery',
    );
    assert.ok(groceryCurrent.length > 0);
  });
});
