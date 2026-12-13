import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import type {
  AnnualPaymentsCount,
  CountryPresetCode,
  DebtAccount,
  PayCycle,
  PayrollExtraDeduction,
  Transaction,
  TransactionCategory,
  UserProfile,
} from '../types/finance';
import {
  computeBudgetSummary,
  getDefaultBudgetPeriod,
  simulateDebtPayoff,
} from './financeService';
import {
  buildTransactionFingerprint,
  currentMonthDate,
  excelDateToIso,
  normalizeDateInput,
  toLocalIsoDate,
} from './dateService';
import {
  parseNumericAmount,
  partitionImportDuplicates,
  type NumericAmountFormat,
} from './importerService';
import {PERSONA_PRESETS} from './personasData';
import {
  computePayrollBreakdown,
  computePayrollFromGrossMonthly,
  getDefaultPayrollConfigForCountry,
  roundCents,
  type PayrollConfig,
} from './payrollService';

interface BudgetPeriodFixture {
  id: string;
  input: {
    period: string;
    profile: {
      mode: UserProfile['mode'];
      region: UserProfile['region'];
      countryCode: CountryPresetCode;
      currency: UserProfile['currency'];
      payCycle: PayCycle;
      incomePerCycle: string;
      liquidSavings: string;
      householdSize: number;
      businessTaxReserveRate: number;
    };
    subscriptions: Array<{id: string; monthlyCost: string; activeInRotation: boolean}>;
    transactions: Array<{
      id: string;
      date: string;
      amount: string;
      type: Transaction['type'];
      category: TransactionCategory;
    }>;
  };
  expected: Record<string, string>;
}

interface DateFixture {
  id: string;
  kind: string;
  input: {
    timestamp?: string;
    timeZone?: string;
    year?: number;
    month?: number;
    day?: number;
    hour?: number;
    minute?: number;
    raw?: string;
    existing?: {date: string; type: Transaction['type']; amount: string; description: string};
    incoming?: {date: string; type: Transaction['type']; amount: string; description: string};
  };
  expected: Record<string, string | boolean>;
}

interface AmountFixture {
  id: string;
  raw: string;
  expected: Record<NumericAmountFormat, string | null>;
}

interface PayrollFixture {
  id: string;
  input: {
    countryCode: CountryPresetCode;
    payCycle: PayCycle;
    annualPaymentsCount: AnnualPaymentsCount;
    amountPerCycle?: string;
    grossMonthly?: string;
    inputMode?: 'gross' | 'net';
    socialSecurityPct: number;
    thirteenthSocialSecurityPct?: number;
    educationalInsurancePct: number;
    flatIncomeTaxPct?: number;
    useProgressivePanamaIsr?: boolean;
    extraDeductions: Array<{
      id: string;
      label: string;
      type: 'fixed' | 'percent';
      value: string | number;
    }>;
  };
  expected: Record<string, unknown>;
}

interface DebtFixture {
  id: string;
  input: {
    debts: Array<{id: string; balance: string; apr: number; minPayment: string}>;
    extraMonthlyPayment: string;
  };
  expected: Record<string, Record<string, unknown>>;
}

interface GoldenFixtures {
  suites: {
    budgetPeriods: BudgetPeriodFixture[];
    localDatesAndDedupe: DateFixture[];
    amountParsing: AmountFixture[];
    flatRatePayroll: PayrollFixture[];
    panamaPayroll: PayrollFixture[];
    debtPayoff: DebtFixture[];
  };
}

const fixtures = JSON.parse(
  readFileSync(new URL('../../packages/contracts/golden-fixtures.json', import.meta.url), 'utf8'),
) as GoldenFixtures;

function makeProfile(input: BudgetPeriodFixture['input']['profile']): UserProfile {
  return {
    id: 'golden-profile',
    name: 'Golden Fixture',
    roleLabel: 'Golden fixture',
    language: input.region.startsWith('en') ? 'en' : 'es',
    mode: input.mode,
    region: input.region,
    countryCode: input.countryCode,
    currency: input.currency,
    payCycle: input.payCycle,
    householdSize: input.householdSize,
    age: 30,
    incomePerCycle: Number(input.incomePerCycle),
    liquidSavings: Number(input.liquidSavings),
    businessTaxReserveRate: input.businessTaxReserveRate,
    gigInputs: {grossMonthly: 0, fuelMonthly: 0, maintenanceMonthly: 0, platformFeePct: 0},
    privacySettings: {localOnly: true, aiEnabled: false},
    tourCompleted: true,
  };
}

function toPayrollConfig(input: PayrollFixture['input']): PayrollConfig {
  const defaults = getDefaultPayrollConfigForCountry(input.countryCode);
  const extraDeductions: PayrollExtraDeduction[] = input.extraDeductions.map((deduction) => ({
    ...deduction,
    value: Number(deduction.value),
  }));
  return {
    ...defaults,
    countryCode: input.countryCode,
    annualPaymentsCount: input.annualPaymentsCount,
    includeThirteenthMonth: input.annualPaymentsCount === 13,
    socialSecurityPct: input.socialSecurityPct,
    thirteenthSocialSecurityPct: input.thirteenthSocialSecurityPct ?? 0,
    educationalInsurancePct: input.educationalInsurancePct,
    flatIncomeTaxPct: input.flatIncomeTaxPct ?? 0,
    useProgressivePanamaIsr: input.useProgressivePanamaIsr ?? false,
    extraDeductions,
  };
}

function assertMoney(actual: number, expected: unknown, label: string): void {
  assert.equal(roundCents(actual).toFixed(2), expected, label);
}

function makeDuplicateTransaction(
  id: string,
  transaction: NonNullable<DateFixture['input']['existing']>,
): Transaction {
  return {
    id,
    date: transaction.date,
    description: transaction.description,
    amount: Number(transaction.amount),
    type: transaction.type,
    category: 'micro_leak',
    wallet: 'personal',
  };
}

test('all 25 TypeScript golden vectors remain covered', () => {
  const {suites} = fixtures;
  const vectorCount =
    suites.budgetPeriods.length +
    suites.localDatesAndDedupe.length +
    suites.amountParsing.length +
    suites.flatRatePayroll.length +
    suites.panamaPayroll.length +
    suites.debtPayoff.length;
  assert.equal(vectorCount, 25);
});

test('budget period vectors isolate month transactions and honor the explicit all-history period', () => {
  for (const fixture of fixtures.suites.budgetPeriods) {
    const transactions: Transaction[] = fixture.input.transactions.map((transaction) => ({
      id: transaction.id,
      date: transaction.date,
      description: transaction.id,
      amount: Number(transaction.amount),
      type: transaction.type,
      category: transaction.category,
      wallet: 'personal',
    }));
    const subscriptions = fixture.input.subscriptions.map((subscription) => ({
      ...subscription,
      monthlyCost: Number(subscription.monthlyCost),
      name: subscription.id,
      category: 'streaming' as const,
    }));
    const summary = computeBudgetSummary(
      makeProfile(fixture.input.profile),
      transactions,
      subscriptions,
      fixture.input.period,
    );
    for (const [key, expected] of Object.entries(fixture.expected)) {
      assertMoney(summary[key as keyof typeof summary] as number, expected, `${fixture.id}.${key}`);
    }

    if (fixture.id === 'multi_month_period_isolation_nov_2026') {
      const allHistory = computeBudgetSummary(
        makeProfile(fixture.input.profile),
        transactions,
        subscriptions,
        'all',
      );
      assert.equal(allHistory.housingUtilities, 1440);
    }
  }
});

test('date and deduplication vectors use local calendar components and canonical fingerprints', () => {
  for (const fixture of fixtures.suites.localDatesAndDedupe) {
    const {input, expected} = fixture;
    switch (fixture.kind) {
      case 'timestamp_to_local_date':
        assert.equal(
          toLocalIsoDate(new Date(input.timestamp!), input.timeZone),
          expected.localDate,
          fixture.id,
        );
        break;
      case 'excel_date_components':
        assert.equal(
          excelDateToIso(
            new Date(input.year!, input.month! - 1, input.day!, input.hour!, input.minute!),
          ),
          expected.localDate,
          fixture.id,
        );
        break;
      case 'date_string_normalize':
        assert.equal(
          normalizeDateInput(input.raw!, 'dmy'),
          expected.localDate,
          fixture.id,
        );
        break;
      case 'date_string_normalize_variants':
        assert.equal(normalizeDateInput('03/04/2026', 'dmy'), expected.dmy, fixture.id);
        assert.equal(normalizeDateInput('03/04/2026', 'mdy'), expected.mdy, fixture.id);
        break;
      case 'dedupe_fingerprint': {
        const existing = input.existing!;
        const incoming = input.incoming!;
        const fingerprint = buildTransactionFingerprint(
          incoming.date,
          incoming.type,
          Number(incoming.amount),
          incoming.description,
        );
        assert.equal(fingerprint, expected.fingerprint, fixture.id);
        const partition = partitionImportDuplicates(
          [makeDuplicateTransaction('incoming', incoming)],
          [makeDuplicateTransaction('existing', existing)],
        );
        assert.equal(partition.duplicates.length > 0, expected.isDuplicate, fixture.id);
        break;
      }
      default:
        assert.fail(`Unrecognized date fixture kind: ${fixture.kind}`);
    }
  }
});

test('amount parsing vectors match auto and explicit regional formats', () => {
  for (const fixture of fixtures.suites.amountParsing) {
    for (const mode of ['auto', 'dot_decimal', 'comma_decimal'] as const) {
      const expected = fixture.expected[mode];
      const parsed = parseNumericAmount(fixture.raw, mode);
      if (expected === null) {
        assert.ok(Number.isNaN(parsed), `${fixture.id}.${mode} must be rejected`);
      } else {
        assertMoney(parsed, expected, `${fixture.id}.${mode}`);
      }
    }
  }
});

test('flat-rate payroll vectors annualize 12, 13, and 14 payments exactly once', () => {
  for (const fixture of fixtures.suites.flatRatePayroll) {
    const {input, expected} = fixture;
    const result = computePayrollBreakdown(
      Number(input.amountPerCycle),
      input.inputMode!,
      input.payCycle,
      toPayrollConfig(input),
    );
    for (const [key, value] of Object.entries(expected)) {
      if (key === 'isReachable') {
        assert.equal(result.isReachable, value, fixture.id);
      } else {
        assertMoney(result[key as keyof typeof result] as number, value, `${fixture.id}.${key}`);
      }
    }
  }
});

test('Panama payroll vectors match progressive ISR and statutory deductions', () => {
  for (const fixture of fixtures.suites.panamaPayroll) {
    const {input, expected} = fixture;
    const result = computePayrollFromGrossMonthly(
      Number(input.grossMonthly),
      input.payCycle,
      toPayrollConfig(input),
    );
    for (const [key, value] of Object.entries(expected)) {
      if (key === 'thirteenthMonth') {
        const thirteenthMonth = value as Record<string, unknown>;
        for (const [field, expectedAmount] of Object.entries(thirteenthMonth)) {
          assertMoney(
            result.thirteenthMonth[field as keyof typeof result.thirteenthMonth] as number,
            expectedAmount,
            `${fixture.id}.thirteenthMonth.${field}`,
          );
        }
      } else if (typeof value === 'boolean') {
        assert.equal(result[key as keyof typeof result], value, `${fixture.id}.${key}`);
      } else if (key === 'taxBracket') {
        assert.equal(result.taxBracket, value, `${fixture.id}.${key}`);
      } else {
        assertMoney(result[key as keyof typeof result] as number, value, `${fixture.id}.${key}`);
      }
    }
  }
});

test('debt payoff vectors expose both 360-month cap flags and unpaid balances', () => {
  for (const fixture of fixtures.suites.debtPayoff) {
    const debts: DebtAccount[] = fixture.input.debts.map((debt) => ({
      ...debt,
      balance: Number(debt.balance),
      minPayment: Number(debt.minPayment),
      label: debt.id,
      category: 'personal_loan',
    }));

    for (const [strategy, expected] of Object.entries(fixture.expected)) {
      const result = simulateDebtPayoff(
        debts,
        Number(fixture.input.extraMonthlyPayment),
        strategy as 'avalanche' | 'snowball',
      );
      for (const [key, value] of Object.entries(expected)) {
        if (key === 'totalInterestPaid' || key === 'totalPaid' || key === 'baselineInterest' ||
          key === 'interestSaved' || key === 'unpaidBalanceAtCap' || key === 'baselineUnpaidBalanceAtCap') {
          assertMoney(result[key as keyof typeof result] as number, value, `${fixture.id}.${strategy}.${key}`);
        } else {
          assert.equal(result[key as keyof typeof result], value, `${fixture.id}.${strategy}.${key}`);
        }
      }
    }
  }
});

test('the default budget period is local and demo dates follow the current month', () => {
  assert.equal(
    getDefaultBudgetPeriod(PERSONA_PRESETS[0].state.transactions),
    currentMonthDate(1).slice(0, 7),
  );
});
