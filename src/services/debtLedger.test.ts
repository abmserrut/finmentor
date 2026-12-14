import test from 'node:test';
import assert from 'node:assert/strict';
import type {CurrencyCode, DebtAccount, Transaction} from '../types/finance';
import {
  getQuickLogPresetAmounts,
  reconcileLinkedDebtPayment,
  simulateDebtPayoff,
} from './financeService';

test('currency presets use realistic scales across all supported currencies', () => {
  const currencies: CurrencyCode[] = [
    'USD',
    'EUR',
    'GBP',
    'MXN',
    'COP',
    'BRL',
    'ARS',
    'UYU',
    'CLP',
    'PEN',
  ];
  const expectedPresets = ['coffee', 'fuel', 'fun', 'groceries', 'transit', 'utilities'];

  for (const currency of currencies) {
    const amounts = getQuickLogPresetAmounts(currency);
    assert.deepEqual(Object.keys(amounts).sort(), expectedPresets);
    assert.ok(Object.values(amounts).every((amount) => Number.isFinite(amount) && amount > 0));
    assert.ok(amounts.coffee > amounts.transit);
    assert.ok(amounts.groceries > amounts.coffee);
  }

  assert.ok(getQuickLogPresetAmounts('COP').groceries >= 10000);
  assert.ok(getQuickLogPresetAmounts('CLP').groceries >= 10000);
  assert.ok(getQuickLogPresetAmounts('ARS').groceries >= 10000);
  assert.ok(getQuickLogPresetAmounts('MXN').groceries >= 500);
  assert.ok(getQuickLogPresetAmounts('USD').groceries < 100);
  assert.ok(getQuickLogPresetAmounts('EUR').groceries < 100);
});

test('linked debt payments reconcile add, edit, delete, undo, and capped amounts', () => {
  const debt: DebtAccount = {
    id: 'card-1',
    label: 'Card',
    category: 'credit_card',
    balance: 100,
    apr: 20,
    minPayment: 10,
  };
  const payment: Transaction = {
    id: 'payment-1',
    date: '2026-12-13',
    description: 'Card payment',
    amount: 30,
    type: 'expense',
    category: 'debt_payment',
    wallet: 'personal',
    debtId: debt.id,
  };

  const added = reconcileLinkedDebtPayment([debt], undefined, payment);
  assert.equal(added.debts[0].balance, 70);
  assert.equal(added.transaction?.debtPaymentApplied, 30);

  const edited = reconcileLinkedDebtPayment(added.debts, added.transaction, {
    ...added.transaction!,
    amount: 45,
  });
  assert.equal(edited.debts[0].balance, 55);
  assert.equal(edited.transaction?.debtPaymentApplied, 45);

  const editUndone = reconcileLinkedDebtPayment(
    edited.debts,
    edited.transaction,
    added.transaction,
  );
  assert.equal(editUndone.debts[0].balance, 70);
  assert.equal(editUndone.transaction?.debtPaymentApplied, 30);

  const deleted = reconcileLinkedDebtPayment(added.debts, added.transaction);
  assert.equal(deleted.debts[0].balance, 100);
  const deleteUndone = reconcileLinkedDebtPayment(deleted.debts, undefined, added.transaction);
  assert.equal(deleteUndone.debts[0].balance, 70);

  const capped = reconcileLinkedDebtPayment(
    [{...debt, balance: 20}],
    undefined,
    {...payment, id: 'overpayment', amount: 50},
  );
  assert.equal(capped.debts[0].balance, 0);
  assert.equal(capped.transaction?.debtPaymentApplied, 20);
  assert.equal(reconcileLinkedDebtPayment(capped.debts, capped.transaction).debts[0].balance, 20);
});

test('interest-only or under-minimum debt reports the unpaid 360-month cap', () => {
  const debt: DebtAccount = {
    id: 'interest-only',
    label: 'Interest-only balance',
    category: 'credit_card',
    balance: 10000,
    apr: 24,
    minPayment: 200,
  };
  const result = simulateDebtPayoff([debt], 0, 'avalanche');

  assert.equal(result.monthsToPayoff, 360);
  assert.equal(result.baselineMonths, 360);
  assert.equal(result.maxMonthsReached, true);
  assert.equal(result.baselineMaxMonthsReached, true);
  assert.ok(result.unpaidBalanceAtCap > 0);
  assert.equal(result.baselineUnpaidBalanceAtCap, result.unpaidBalanceAtCap);
  assert.equal(result.timeline.at(-1)?.remainingBalance, result.unpaidBalanceAtCap);
});
