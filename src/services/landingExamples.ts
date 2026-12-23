import {
  computeEnvelopeAlerts,
  computeSavingsGoalProgress,
  simulateDebtPayoff,
  type EnvelopeAlert,
  type SavingsGoalProgress,
  type DebtSimulationResult,
} from './financeService';
import {
  buildPayrollSettings,
  getDefaultPayrollConfigForCountry,
  roundCents,
  type PayrollBreakdown,
} from './payrollService';
import type {
  AnnualPaymentsCount,
  CategoryEnvelope,
  CurrencyCode,
  DebtAccount,
  PayCycle,
  SavingsGoal,
  Transaction,
} from '../types/finance';

export const PAYCHECK_COUNTRY_CODE = 'PA' as const;
export const PAYCHECK_CURRENCY: CurrencyCode = 'USD';
export const PAYCHECK_DEFAULT_MONTHLY_GROSS = 4000;
export const PAYCHECK_GROSS_MIN = 2400;
export const PAYCHECK_GROSS_MAX = 6000;
export const PAYCHECK_GROSS_STEP = 200;

export const PAYCHECK_CYCLE_VALUES = ['semi_monthly', 'monthly'] as const;
export type PaycheckCycle = (typeof PAYCHECK_CYCLE_VALUES)[number];

export interface PaycheckExampleScenario {
  id: PaycheckCycle;
  countryCode: typeof PAYCHECK_COUNTRY_CODE;
  currency: CurrencyCode;
  monthlyGross: number;
  amountPerCycle: number;
  payCycle: PayCycle;
  annualPaymentsCount: AnnualPaymentsCount;
  breakdown: PayrollBreakdown;
}

function clampMonthlyGross(value: number): number {
  if (!Number.isFinite(value)) return PAYCHECK_DEFAULT_MONTHLY_GROSS;
  return Math.min(PAYCHECK_GROSS_MAX, Math.max(PAYCHECK_GROSS_MIN, value));
}

/**
 * Runs the real payroll engine on a clearly labeled Panama example.
 * Semi-monthly keeps the statutory 13-payment preset; monthly uses 12 payments.
 */
export function computePaycheckExample(
  monthlyGross: number,
  cycle: PaycheckCycle,
): PaycheckExampleScenario {
  const safeMonthlyGross = clampMonthlyGross(monthlyGross);
  const baseConfig = getDefaultPayrollConfigForCountry(PAYCHECK_COUNTRY_CODE);

  if (cycle === 'monthly') {
    const annualPaymentsCount: AnnualPaymentsCount = 12;
    const config = {
      ...baseConfig,
      annualPaymentsCount,
      includeThirteenthMonth: false,
    };
    const amountPerCycle = safeMonthlyGross;
    const {breakdown} = buildPayrollSettings(amountPerCycle, 'gross', 'monthly_12', config);
    return {
      id: 'monthly',
      countryCode: PAYCHECK_COUNTRY_CODE,
      currency: PAYCHECK_CURRENCY,
      monthlyGross: safeMonthlyGross,
      amountPerCycle,
      payCycle: 'monthly_12',
      annualPaymentsCount,
      breakdown,
    };
  }

  const annualPaymentsCount: AnnualPaymentsCount = 13;
  const config = {
    ...baseConfig,
    annualPaymentsCount,
    includeThirteenthMonth: true,
  };
  const amountPerCycle = roundCents(safeMonthlyGross / 2);
  const {breakdown} = buildPayrollSettings(amountPerCycle, 'gross', 'quincenal', config);
  return {
    id: 'semi_monthly',
    countryCode: PAYCHECK_COUNTRY_CODE,
    currency: PAYCHECK_CURRENCY,
    monthlyGross: safeMonthlyGross,
    amountPerCycle,
    payCycle: 'quincenal',
    annualPaymentsCount,
    breakdown,
  };
}

export function formatLandingMoney(
  amount: number,
  currency: CurrencyCode,
  lang: 'en' | 'es',
): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  try {
    return new Intl.NumberFormat(lang === 'es' ? 'es-PA' : 'en-US', {
      style: 'currency',
      currency,
      currencyDisplay: 'narrowSymbol',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(safe);
  } catch {
    return `${safe.toFixed(2)} ${currency}`;
  }
}

export function formatLandingPercent(value: number, lang: 'en' | 'es'): string {
  const safe = Number.isFinite(value) ? value : 0;
  const rounded = Math.round(safe * 100) / 100;
  return `${new Intl.NumberFormat(lang === 'es' ? 'es-PA' : 'en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(rounded)}%`;
}

function clampNumber(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

export const LANDING_EXAMPLE_CURRENCY: CurrencyCode = 'USD';

export const DEBT_STRATEGY_VALUES = ['avalanche', 'snowball'] as const;
export type DebtStrategy = (typeof DEBT_STRATEGY_VALUES)[number];

export const DEBT_EXTRA_MIN = 0;
export const DEBT_EXTRA_MAX = 400;
export const DEBT_EXTRA_STEP = 50;
export const DEBT_DEFAULT_EXTRA = 150;

/**
 * Sample balances and rates used by the public debt plan example.
 * Mirrors a realistic two-debt household: a high-rate card and a lower-rate loan.
 */
export const DEBT_EXAMPLE_DEBTS: DebtAccount[] = [
  {
    id: 'landing_debt_card',
    label: 'Card balance',
    category: 'credit_card',
    balance: 3200,
    apr: 24,
    minPayment: 85,
  },
  {
    id: 'landing_debt_loan',
    label: 'Personal loan',
    category: 'personal_loan',
    balance: 1200,
    apr: 9.5,
    minPayment: 55,
  },
];

/**
 * Stress example whose minimum payment is below monthly interest.
 * Used by tests and component warning coverage to verify the 360-month cap flags.
 */
export const DEBT_CAP_STRESS_DEBTS: DebtAccount[] = [
  {
    id: 'landing_debt_cap_stress',
    label: 'High-rate revolving balance',
    category: 'credit_card',
    balance: 9000,
    apr: 32,
    minPayment: 40,
  },
];

export interface DebtExampleScenario {
  currency: CurrencyCode;
  debts: DebtAccount[];
  extraMonthlyPayment: number;
  strategy: DebtStrategy;
  result: DebtSimulationResult;
}

/**
 * Runs the real debt payoff simulator with an example extra payment.
 * The 360-month cap flags stay exposed so the UI can warn when a balance survives.
 */
export function computeDebtExample(
  extraMonthlyPayment: number,
  strategy: DebtStrategy,
  debts: DebtAccount[] = DEBT_EXAMPLE_DEBTS,
): DebtExampleScenario {
  const safeStrategy: DebtStrategy = strategy === 'snowball' ? 'snowball' : 'avalanche';
  const safeExtra = clampNumber(
    extraMonthlyPayment,
    DEBT_EXTRA_MIN,
    DEBT_EXTRA_MAX,
    DEBT_DEFAULT_EXTRA,
  );
  const safeDebts = debts.map((debt) => ({...debt}));
  return {
    currency: LANDING_EXAMPLE_CURRENCY,
    debts: safeDebts,
    extraMonthlyPayment: safeExtra,
    strategy: safeStrategy,
    result: simulateDebtPayoff(safeDebts, safeExtra, safeStrategy),
  };
}

export const ENVELOPE_EXAMPLE_PERIOD = '2026-12';

export const ENVELOPE_EXAMPLE_ENVELOPES: CategoryEnvelope[] = [
  {category: 'essentials_grocery', monthlyLimit: 450},
  {category: 'commute_essential', monthlyLimit: 160},
  {category: 'fun_fund', monthlyLimit: 120},
];

/**
 * Sample month with normal rows plus income and prior-month noise.
 * The real envelope engine ignores non-expense rows and other periods.
 */
export const ENVELOPE_EXAMPLE_TRANSACTIONS: Transaction[] = [
  {
    id: 'landing_env_grocery_1',
    date: '2026-12-04',
    description: 'Supermarket run',
    amount: 235,
    type: 'expense',
    category: 'essentials_grocery',
    wallet: 'personal',
  },
  {
    id: 'landing_env_grocery_2',
    date: '2026-12-11',
    description: 'Corner market',
    amount: 160,
    type: 'expense',
    category: 'essentials_grocery',
    wallet: 'personal',
  },
  {
    id: 'landing_env_commute_1',
    date: '2026-12-03',
    description: 'Metro and bus pass',
    amount: 64,
    type: 'expense',
    category: 'commute_essential',
    wallet: 'personal',
  },
  {
    id: 'landing_env_commute_2',
    date: '2026-12-09',
    description: 'Weekend fuel share',
    amount: 48,
    type: 'expense',
    category: 'commute_essential',
    wallet: 'personal',
  },
  {
    id: 'landing_env_fun_1',
    date: '2026-12-06',
    description: 'Movie night',
    amount: 55,
    type: 'expense',
    category: 'fun_fund',
    wallet: 'personal',
  },
  {
    id: 'landing_env_fun_2',
    date: '2026-12-13',
    description: 'Shared dinner',
    amount: 79,
    type: 'expense',
    category: 'fun_fund',
    wallet: 'personal',
  },
  {
    id: 'landing_env_income_1',
    date: '2026-12-01',
    description: 'Sample paycheck',
    amount: 2000,
    type: 'income',
    category: 'essentials_grocery',
    wallet: 'personal',
  },
  {
    id: 'landing_env_prior_month',
    date: '2026-11-28',
    description: 'Previous month groceries',
    amount: 500,
    type: 'expense',
    category: 'essentials_grocery',
    wallet: 'personal',
  },
];

export interface EnvelopeExampleScenario {
  period: string;
  currency: CurrencyCode;
  alerts: EnvelopeAlert[];
}

export function computeEnvelopeExample(): EnvelopeExampleScenario {
  return {
    period: ENVELOPE_EXAMPLE_PERIOD,
    currency: LANDING_EXAMPLE_CURRENCY,
    alerts: computeEnvelopeAlerts(
      ENVELOPE_EXAMPLE_TRANSACTIONS,
      ENVELOPE_EXAMPLE_ENVELOPES,
      ENVELOPE_EXAMPLE_PERIOD,
    ),
  };
}

export const SAVINGS_GOAL_EXAMPLE: SavingsGoal = {
  id: 'landing_goal_emergency',
  title: 'Emergency fund',
  targetAmount: 3000,
  currentAmount: 1850,
};

export interface SavingsGoalExampleScenario {
  goal: SavingsGoal;
  progress: SavingsGoalProgress;
  currency: CurrencyCode;
}

export function computeSavingsGoalExample(
  goal: SavingsGoal = SAVINGS_GOAL_EXAMPLE,
): SavingsGoalExampleScenario {
  const safeGoal = {
    ...goal,
    targetAmount: Number.isFinite(goal.targetAmount) ? goal.targetAmount : 0,
    currentAmount: Number.isFinite(goal.currentAmount) ? goal.currentAmount : 0,
  };
  return {
    goal: safeGoal,
    progress: computeSavingsGoalProgress(safeGoal),
    currency: LANDING_EXAMPLE_CURRENCY,
  };
}
