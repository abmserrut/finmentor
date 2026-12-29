import type {
  AppState,
  CurrencyCode,
  DebtAccount,
  LanguageCode,
  LocalizedText,
  PayCycle,
  Transaction,
  TransactionCategory,
} from '../types/finance';
import {toLocalIsoDate} from './dateService';
import {normalizeToMonthly} from './financeService';
import {formatCurrency} from './i18nService';
import {buildPayrollSettings, roundCents} from './payrollService';

export type GuidedPlanGoal =
  | 'organize_budget'
  | 'lower_debt'
  | 'safety_cushion'
  | 'understand_expense';

export const GUIDED_PLAN_GOALS: {
  id: GuidedPlanGoal;
  label: LocalizedText;
}[] = [
  {
    id: 'organize_budget',
    label: {
      es: 'Organizar mi presupuesto',
      en: 'Organize my monthly budget',
    },
  },
  {
    id: 'lower_debt',
    label: {
      es: 'Bajar mis deudas',
      en: 'Lower my debt',
    },
  },
  {
    id: 'safety_cushion',
    label: {
      es: 'Armar un colchón de ahorro',
      en: 'Build a safety cushion',
    },
  },
  {
    id: 'understand_expense',
    label: {
      es: 'Entender un gasto o meta',
      en: 'Understand an expense or goal',
    },
  },
];

export const GUIDED_PLAN_STEPS = [
  'income',
  'bills',
  'debts',
  'savings',
  'summary',
] as const;

export type GuidedPlanStep = (typeof GUIDED_PLAN_STEPS)[number];

export const GUIDED_BILL_FIELDS = ['rent', 'food', 'utilities', 'commute'] as const;
export type GuidedBillField = (typeof GUIDED_BILL_FIELDS)[number];

export interface GuidedIncomeAnswer {
  amountPerCycle: number;
  payCycle: PayCycle;
}

export interface GuidedBillsAnswer {
  rent: number | null;
  food: number | null;
  utilities: number | null;
  commute: number | null;
}

export type GuidedDebtAnswer =
  | {kind: 'none'}
  | {
      kind: 'value';
      totalBalance: number;
      monthlyMinimum: number | null;
    }
  | null;

/**
 * A value of null means the user skipped that field. A numeric zero is an
 * explicit answer and stays distinct from a skipped field.
 */
export interface GuidedPlanAnswers {
  goal: GuidedPlanGoal;
  income: GuidedIncomeAnswer | null;
  bills: GuidedBillsAnswer | null;
  debts: GuidedDebtAnswer;
  savings: number | null;
}

export interface GuidedPlanTotals {
  monthlyIncome: number | null;
  monthlyBills: number | null;
  monthlyDebtMinimum: number | null;
  estimatedLeftOver: number | null;
}

export type GuidedEstimateStatus =
  | 'left_over'
  | 'shortfall'
  | 'balanced'
  | 'unavailable';

export interface GuidedPlanSummaryLine {
  id: 'income' | 'bills' | 'debts' | 'savings';
  label: string;
  value: string;
  provided: boolean;
}

export interface GuidedBillsBreakdownLine {
  id: GuidedBillField;
  label: string;
  value: string;
  provided: boolean;
}

export interface GuidedPlanSummary {
  monthlyIncome: number | null;
  monthlyBills: number | null;
  monthlyDebtMinimum: number | null;
  estimatedLeftOver: number | null;
  estimateStatus: GuidedEstimateStatus;
  takeaway: string;
  nextStep: string;
  debtNote: string | null;
  lines: GuidedPlanSummaryLine[];
  billsBreakdown: GuidedBillsBreakdownLine[];
}

export function getGuidedGoalLabel(goal: GuidedPlanGoal, lang: LanguageCode): string {
  return GUIDED_PLAN_GOALS.find((item) => item.id === goal)?.label[lang] ?? '';
}

export function parseGuidedAmount(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const withoutSymbols = trimmed.replace(/[$€\s]/g, '');
  if (!withoutSymbols) return null;
  const normalized = /^\d{1,3}(,\d{3})+(\.\d+)?$/.test(withoutSymbols)
    ? withoutSymbols.replace(/,/g, '')
    : withoutSymbols.replace(',', '.');
  const value = Number(normalized);
  if (!Number.isFinite(value) || value < 0) return null;
  return roundCents(value);
}

export function buildGuidedBillsAnswer(
  values: Partial<Record<GuidedBillField, number | null>>,
): GuidedBillsAnswer | null {
  const bills: GuidedBillsAnswer = {
    rent: values.rent ?? null,
    food: values.food ?? null,
    utilities: values.utilities ?? null,
    commute: values.commute ?? null,
  };
  const hasAnyValue = GUIDED_BILL_FIELDS.some((field) => bills[field] !== null);
  return hasAnyValue ? bills : null;
}

export function calculateGuidedPlanTotals(answers: GuidedPlanAnswers): GuidedPlanTotals {
  const monthlyIncome =
    answers.income === null
      ? null
      : roundCents(normalizeToMonthly(answers.income.amountPerCycle, answers.income.payCycle));

  let monthlyBills: number | null = null;
  if (answers.bills !== null) {
    const providedBills = GUIDED_BILL_FIELDS
      .map((field) => answers.bills?.[field] ?? null)
      .filter((value): value is number => value !== null);
    if (providedBills.length > 0) {
      monthlyBills = roundCents(providedBills.reduce((sum, value) => sum + value, 0));
    }
  }

  let monthlyDebtMinimum: number | null = null;
  if (answers.debts !== null) {
    monthlyDebtMinimum = answers.debts.kind === 'none'
      ? 0
      : answers.debts.monthlyMinimum ?? 0;
  }

  let estimatedLeftOver: number | null = null;
  if (monthlyIncome !== null && monthlyBills !== null) {
    estimatedLeftOver = roundCents(
      monthlyIncome - monthlyBills - (monthlyDebtMinimum ?? 0),
    );
  }

  return {
    monthlyIncome,
    monthlyBills,
    monthlyDebtMinimum,
    estimatedLeftOver,
  };
}

function getEstimateStatus(estimatedLeftOver: number | null): GuidedEstimateStatus {
  if (estimatedLeftOver === null) return 'unavailable';
  if (estimatedLeftOver > 0.004) return 'left_over';
  if (estimatedLeftOver < -0.004) return 'shortfall';
  return 'balanced';
}

function buildNextStep(
  answers: GuidedPlanAnswers,
  totals: GuidedPlanTotals,
  status: GuidedEstimateStatus,
  lang: LanguageCode,
  money: (amount: number) => string,
): string {
  const es = lang === 'es';
  const gap = totals.estimatedLeftOver === null ? 0 : Math.abs(totals.estimatedLeftOver);

  if (answers.goal === 'lower_debt') {
    if (answers.debts?.kind === 'none') {
      return es
        ? 'Mantén tus deudas en cero y guarda un monto pequeño en ahorro en tu próximo pago.'
        : 'Keep debt at zero and move a small amount into savings on your next payday.';
    }
    if (answers.debts?.kind === 'value') {
      return es
        ? 'Paga el mínimo de todas tus deudas y dirige cualquier extra primero al saldo con la tasa más alta.'
        : 'Pay the minimum on every debt, then put any extra toward the highest-rate balance first.';
    }
    return es
      ? 'Anota el saldo, la tasa y el pago mínimo de cada deuda para elegir una meta.'
      : 'List each debt balance, rate, and minimum payment so you can choose one target.';
  }

  if (answers.goal === 'safety_cushion') {
    if (totals.monthlyBills !== null && totals.monthlyBills > 0) {
      const target = money(totals.monthlyBills);
      if (answers.savings !== null && answers.savings >= totals.monthlyBills) {
        return es
          ? `Mantén un mes de gastos esenciales (${target}) en ahorro y suma un poco más para tu próxima meta.`
          : `Keep one month of essential bills (${target}) in savings, then add a little more for your next goal.`;
      }
      return es
        ? `Aparta un monto pequeño en cada pago hasta que tu ahorro llegue a ${target} para cubrir un mes de gastos esenciales.`
        : `Set aside a small amount each payday until savings reach ${target} for one month of essential bills.`;
    }
    return es
      ? 'Aparta en un lugar de ahorro separado un monto pequeño que puedas repetir en tu próximo pago.'
      : 'Set aside a small amount you can repeat on your next payday in a separate savings place.';
  }

  if (answers.goal === 'understand_expense') {
    if (totals.monthlyBills !== null) {
      return es
        ? `Compara este gasto con tus ${money(totals.monthlyBills)} de gastos esenciales del mes y decide si aún cabe este mes.`
        : `Compare this expense with your ${money(totals.monthlyBills)} in monthly essentials and decide if it still fits this month.`;
    }
    return es
      ? 'Compara el gasto con tu ingreso mensual y tus gastos fijos para ver qué cambia.'
      : 'Compare the expense with your monthly income and main bills so you can see what it changes.';
  }

  if (status === 'left_over') {
    return es
      ? `Aparta parte de los ${money(gap)} que te quedan el día de pago antes de gastarlos.`
      : `Set aside part of the ${money(gap)} left over on payday before you spend.`;
  }
  if (status === 'shortfall') {
    return es
      ? `Reduce un gasto flexible antes de tu próxima fecha de pago para cerrar la diferencia de ${money(gap)}.`
      : `Reduce one flexible expense before your next due date to close the ${money(gap)} gap.`;
  }
  if (status === 'balanced') {
    return es
      ? 'Mantén estables tus gastos fijos y envía un monto pequeño extra a ahorro el día de pago.'
      : 'Keep your main bills steady and send one small extra amount to savings on payday.';
  }
  if (totals.monthlyIncome !== null && totals.monthlyBills === null) {
    return es
      ? 'Agrega tus gastos fijos del mes para ver cuánto te queda.'
      : 'Add your main monthly bills so you can see what is left over.';
  }
  if (totals.monthlyIncome === null && totals.monthlyBills !== null) {
    return es
      ? 'Agrega tu ingreso para ver cuánto te queda.'
      : 'Add your income so you can see what is left over.';
  }
  return es
    ? 'Agrega tu ingreso y tus gastos fijos del mes para ver cuánto te queda.'
    : 'Add your income and main monthly bills so you can see what is left over.';
}

export function buildGuidedPlanSummary(
  answers: GuidedPlanAnswers,
  options: {lang: LanguageCode; currency: CurrencyCode},
): GuidedPlanSummary {
  const {lang, currency} = options;
  const es = lang === 'es';
  const notProvided = es ? 'No indicado' : 'Not provided';
  const money = (amount: number) => formatCurrency(amount, currency);
  const totals = calculateGuidedPlanTotals(answers);
  const estimateStatus = getEstimateStatus(totals.estimatedLeftOver);

  const incomeLine: GuidedPlanSummaryLine = answers.income === null
    ? {
        id: 'income',
        label: es ? 'Ingreso' : 'Income',
        value: notProvided,
        provided: false,
      }
    : {
        id: 'income',
        label: es ? 'Ingreso' : 'Income',
        value: `${money(answers.income.amountPerCycle)} ${es ? 'por pago' : 'per pay'} (${money(totals.monthlyIncome ?? 0)} ${es ? 'al mes' : 'per month'})`,
        provided: true,
      };

  const billsLine: GuidedPlanSummaryLine = totals.monthlyBills === null
    ? {
        id: 'bills',
        label: es ? 'Gastos esenciales' : 'Essential bills',
        value: notProvided,
        provided: false,
      }
    : {
        id: 'bills',
        label: es ? 'Gastos esenciales' : 'Essential bills',
        value: `${money(totals.monthlyBills)} ${es ? 'al mes' : 'per month'}`,
        provided: true,
      };

  let debtsValue = notProvided;
  let debtsProvided = false;
  if (answers.debts?.kind === 'none') {
    debtsValue = es ? 'Sin deudas' : 'No debt';
    debtsProvided = true;
  } else if (answers.debts?.kind === 'value') {
    const minimum = answers.debts.monthlyMinimum === null
      ? notProvided
      : `${money(answers.debts.monthlyMinimum)} ${es ? 'mínimo al mes' : 'minimum per month'}`;
    debtsValue = `${money(answers.debts.totalBalance)} ${es ? 'de saldo' : 'balance'} / ${minimum}`;
    debtsProvided = true;
  }
  const debtsLine: GuidedPlanSummaryLine = {
    id: 'debts',
    label: es ? 'Deudas' : 'Debt',
    value: debtsValue,
    provided: debtsProvided,
  };

  const savingsLine: GuidedPlanSummaryLine = answers.savings === null
    ? {
        id: 'savings',
        label: es ? 'Ahorro actual' : 'Current savings',
        value: notProvided,
        provided: false,
      }
    : {
        id: 'savings',
        label: es ? 'Ahorro actual' : 'Current savings',
        value: money(answers.savings),
        provided: true,
      };

  const billLabels: Record<GuidedBillField, string> = {
    rent: es ? 'Alquiler' : 'Rent',
    food: es ? 'Comida' : 'Food',
    utilities: es ? 'Servicios' : 'Utilities',
    commute: es ? 'Transporte' : 'Commute',
  };
  const billsBreakdown: GuidedBillsBreakdownLine[] = GUIDED_BILL_FIELDS.map((field) => {
    const value = answers.bills?.[field] ?? null;
    return {
      id: field,
      label: billLabels[field],
      value: value === null ? notProvided : money(value),
      provided: value !== null,
    };
  });

  let takeaway = '';
  if (estimateStatus === 'unavailable') {
    if (totals.monthlyIncome !== null) {
      takeaway = es
        ? 'Agrega tus gastos esenciales para estimar lo que queda.'
        : 'Add your essential bills to estimate what is left over.';
    } else if (totals.monthlyBills !== null) {
      takeaway = es
        ? 'Agrega tu ingreso para estimar lo que queda.'
        : 'Add your income to estimate what is left over.';
    } else {
      takeaway = es
        ? 'Agrega ingreso y gastos esenciales para estimar lo que queda.'
        : 'Add income and essential bills to estimate what is left over.';
    }
  } else if (estimateStatus === 'left_over') {
    const amount = money(totals.estimatedLeftOver ?? 0);
    takeaway = es
      ? `Te quedarían aproximadamente ${amount} al mes`
      : `About ${amount} left over each month`;
  } else if (estimateStatus === 'shortfall') {
    const amount = money(Math.abs(totals.estimatedLeftOver ?? 0));
    takeaway = es
      ? `Te faltarían aproximadamente ${amount} al mes`
      : `About ${amount} short each month`;
  } else {
    takeaway = es
      ? 'Tu ingreso y tus gastos esenciales quedan casi iguales'
      : 'Income and essential costs roughly balance each month';
  }

  const debtMinimumMissing =
    answers.debts === null ||
    (answers.debts.kind === 'value' && answers.debts.monthlyMinimum === null);
  const debtNote = totals.estimatedLeftOver !== null && debtMinimumMissing
    ? es
      ? 'No se incluyeron pagos mínimos de deuda en esta estimación.'
      : 'Debt minimum payments were not included in this estimate.'
    : null;

  return {
    monthlyIncome: totals.monthlyIncome,
    monthlyBills: totals.monthlyBills,
    monthlyDebtMinimum: totals.monthlyDebtMinimum,
    estimatedLeftOver: totals.estimatedLeftOver,
    estimateStatus,
    takeaway,
    nextStep: buildNextStep(answers, totals, estimateStatus, lang, money),
    debtNote,
    lines: [incomeLine, billsLine, debtsLine, savingsLine],
    billsBreakdown,
  };
}

export interface ApplyGuidedPlanOptions {
  today?: string;
  nowIso?: string;
}

function makeGuidedBillTransaction(
  category: TransactionCategory,
  amount: number,
  period: string,
  date: string,
  lang: LanguageCode,
): Transaction {
  const descriptions: Record<TransactionCategory, LocalizedText> = {
    housing_utilities: {
      es: 'Alquiler y servicios (plan guiado)',
      en: 'Rent and utilities (guided plan)',
    },
    essentials_grocery: {
      es: 'Comida (plan guiado)',
      en: 'Food (guided plan)',
    },
    commute_essential: {
      es: 'Transporte (plan guiado)',
      en: 'Commute (guided plan)',
    },
    commute_ondemand: {es: 'Transporte', en: 'Commute'},
    health_wellness: {es: 'Salud y bienestar', en: 'Health and wellness'},
    fun_fund: {es: 'Ocio', en: 'Fun fund'},
    subscriptions: {es: 'Suscripciones', en: 'Subscriptions'},
    micro_leak: {es: 'Gastos pequeños', en: 'Small expenses'},
    debt_payment: {es: 'Pago de deuda', en: 'Debt payment'},
    business_expense: {es: 'Gasto de negocio', en: 'Business expense'},
    savings: {es: 'Ahorro', en: 'Savings'},
  };
  const localizedDescription = descriptions[category];
  return {
    id: `guided_${category}_${period}`,
    date,
    description: localizedDescription[lang],
    localizedDescription,
    amount: roundCents(amount),
    type: 'expense',
    category,
    wallet: 'personal',
    ...(category === 'housing_utilities' ? {isRecurring: true} : {}),
  };
}

export function applyGuidedPlanToState(
  state: AppState,
  answers: GuidedPlanAnswers,
  options: ApplyGuidedPlanOptions = {},
): AppState {
  const lang = state.profile.language;
  const today = options.today ?? toLocalIsoDate();
  const period = today.slice(0, 7);

  let profile = state.profile;

  if (answers.income !== null) {
    const amount = roundCents(answers.income.amountPerCycle);
    const payCycle = answers.income.payCycle;
    const nextPayroll = profile.payroll
      ? buildPayrollSettings(amount, 'net', payCycle, profile.payroll).settings
      : undefined;
    profile = {
      ...profile,
      incomePerCycle: amount,
      payCycle,
      ...(nextPayroll ? {payroll: nextPayroll} : {}),
    };
  }

  if (answers.savings !== null) {
    profile = {
      ...profile,
      liquidSavings: roundCents(answers.savings),
    };
  }

  let debts = state.debts;
  if (answers.debts !== null) {
    if (answers.debts.kind === 'none') {
      debts = [];
    } else {
      const balance = roundCents(answers.debts.totalBalance);
      if (balance <= 0) {
        debts = [];
      } else {
        const existing = state.debts[0];
        const minPayment = roundCents(
          answers.debts.monthlyMinimum === null
            ? existing?.minPayment ?? 0
            : answers.debts.monthlyMinimum,
        );
        const defaultLabel: LocalizedText = {
          es: 'Deuda del plan guiado',
          en: 'Guided plan debt',
        };
        const debt: DebtAccount = {
          id: existing?.id ?? `guided_debt_${period}`,
          label: existing?.label ?? defaultLabel[lang],
          localizedLabel: existing?.localizedLabel ?? defaultLabel,
          category: existing?.category ?? 'personal_loan',
          balance,
          apr: existing?.apr ?? 0,
          minPayment,
        };
        debts = [debt];
      }
    }
  }

  let transactions = state.transactions;
  if (answers.bills !== null) {
    const replacements: Transaction[] = [];
    const categoriesToReplace = new Set<TransactionCategory>();

    if (answers.bills.rent !== null || answers.bills.utilities !== null) {
      const housingTotal = roundCents(
        (answers.bills.rent ?? 0) + (answers.bills.utilities ?? 0),
      );
      categoriesToReplace.add('housing_utilities');
      if (housingTotal > 0) {
        replacements.push(
          makeGuidedBillTransaction(
            'housing_utilities',
            housingTotal,
            period,
            today,
            lang,
          ),
        );
      }
    }

    if (answers.bills.food !== null) {
      categoriesToReplace.add('essentials_grocery');
      if (answers.bills.food > 0) {
        replacements.push(
          makeGuidedBillTransaction(
            'essentials_grocery',
            answers.bills.food,
            period,
            today,
            lang,
          ),
        );
      }
    }

    if (answers.bills.commute !== null) {
      categoriesToReplace.add('commute_essential');
      if (answers.bills.commute > 0) {
        replacements.push(
          makeGuidedBillTransaction(
            'commute_essential',
            answers.bills.commute,
            period,
            today,
            lang,
          ),
        );
      }
    }

    if (categoriesToReplace.size > 0) {
      transactions = [
        ...replacements,
        ...state.transactions.filter(
          (transaction) =>
            !(
              transaction.type === 'expense' &&
              transaction.wallet === 'personal' &&
              transaction.date.startsWith(period) &&
              categoriesToReplace.has(transaction.category)
            ),
        ),
      ];
    }
  }

  return {
    ...state,
    profile,
    debts,
    transactions,
    lastUpdatedIso: options.nowIso ?? new Date().toISOString(),
  };
}
