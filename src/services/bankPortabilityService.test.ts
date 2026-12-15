import {describe, it} from 'node:test';
import assert from 'node:assert/strict';
import type {PayCycle} from '../types/finance';
import {computeBudgetSummary, getDefaultBudgetPeriod} from './financeService';
import {PERSONA_PRESETS} from './personasData';
import {buildPaydayTransferPlan, formatPaydayTransferChecklist} from './bankPortabilityService';

function baseState() {
  return structuredClone(PERSONA_PRESETS[0].state);
}

describe('bankPortabilityService', () => {
  it('converts monthly essentials to the selected pay cycle', () => {
    const cases: {cycle: PayCycle; factor: number}[] = [
      {cycle: 'quincenal', factor: 1 / 2},
      {cycle: 'biweekly', factor: 12 / 26},
      {cycle: 'monthly_12', factor: 1},
      {cycle: 'monthly_14', factor: 1},
    ];

    for (const item of cases) {
      const state = baseState();
      state.profile.payCycle = item.cycle;
      const period = getDefaultBudgetPeriod(state.transactions);
      const summary = computeBudgetSummary(state.profile, state.transactions, state.subscriptions, period);
      const plan = buildPaydayTransferPlan(state, state.profile.language);
      const essentials = plan.steps.find((step) => step.kind === 'essentials');

      assert.ok(essentials);
      assert.equal(essentials.amount, Math.round(summary.essentialsTotal * item.factor * 100) / 100);
      assert.equal(plan.cycleLabel.length > 0, true);
    }
  });

  it('highlights the highest-rate debt and adds all minimum payments', () => {
    const state = baseState();
    state.debts = [
      {id: 'debt-low', label: 'Small loan', category: 'personal_loan', balance: 700, apr: 8, minPayment: 25},
      {id: 'debt-high', label: 'Highest rate card 1234 5678 9012', category: 'credit_card', balance: 900, apr: 28, minPayment: 45},
    ];

    const plan = buildPaydayTransferPlan(state, 'en');
    const debtStep = plan.steps.find((step) => step.kind === 'debt');

    assert.ok(debtStep);
    assert.equal(debtStep.amount, 35);
    assert.match(debtStep.detail, /Combined monthly minimums: \$70\.00/);
    assert.match(debtStep.detail, /Highest rate card ••••/);
    assert.doesNotMatch(debtStep.detail, /1234|5678|9012/);
    assert.match(debtStep.detail, /28%/);
  });

  it('returns an empty plan when no income or debts are configured', () => {
    const state = baseState();
    state.profile.incomePerCycle = 0;
    state.transactions = [];
    state.debts = [];
    state.subscriptions = [];

    const plan = buildPaydayTransferPlan(state, 'es');

    assert.equal(plan.isEmpty, true);
    assert.deepEqual(plan.steps, []);
    assert.equal(plan.incomePerCycle, 0);
  });

  it('keeps every suggested amount finite and nonnegative', () => {
    const state = baseState();
    state.profile.incomePerCycle = Number.NaN;
    state.debts = [
      {id: 'debt-invalid', label: 'Invalid debt', category: 'personal_loan', balance: -20, apr: Number.POSITIVE_INFINITY, minPayment: -10},
    ];

    const plan = buildPaydayTransferPlan(state, 'en');

    assert.ok(Number.isFinite(plan.incomePerCycle));
    assert.ok(plan.incomePerCycle >= 0);
    for (const step of plan.steps) {
      assert.ok(Number.isFinite(step.amount));
      assert.ok(step.amount >= 0);
    }
  });

  it('formats a clear bilingual checklist without account details or technical terms', () => {
    const state = baseState();
    state.debts = [
      {id: 'private-debt-id', label: 'Card to prioritize', category: 'credit_card', balance: 1200, apr: 24, minPayment: 60},
    ];
    const planEs = buildPaydayTransferPlan(state, 'es');
    const planEn = buildPaydayTransferPlan(state, 'en');
    const checklistEs = formatPaydayTransferChecklist(planEs, state.profile.currency, state.profile.region, 'es');
    const checklistEn = formatPaydayTransferChecklist(planEn, state.profile.currency, state.profile.region, 'en');

    assert.match(checklistEs, /Ciclo de pago:/);
    assert.match(checklistEs, /Prioriza Card to prioritize/);
    assert.match(checklistEn, /Pay cycle:/);
    assert.match(checklistEn, /Prioritize Card to prioritize/);
    for (const text of [checklistEs, checklistEn]) {
      assert.doesNotMatch(text, /private-debt-id|\bCSV\b|\bJSON\b|\bSchema\b|\bPayload\b|\u2014|\u2013/);
    }
  });
});
