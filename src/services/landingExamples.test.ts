import {describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {
  computeDebtExample,
  computeEnvelopeExample,
  computePaycheckExample,
  computeSavingsGoalExample,
  DEBT_CAP_STRESS_DEBTS,
  DEBT_DEFAULT_EXTRA,
  DEBT_EXTRA_MAX,
  DEBT_EXTRA_MIN,
  formatLandingMoney,
  formatLandingPercent,
  PAYCHECK_DEFAULT_MONTHLY_GROSS,
  PAYCHECK_GROSS_MAX,
  PAYCHECK_GROSS_MIN,
} from './landingExamples';
import {
  LANDING_COPY,
  LANDING_DEFAULT_THEME,
  LANDING_ENGLISH_DISCLAIMER,
  LANDING_LANGUAGE_STORAGE_KEY,
  LANDING_LINKS,
  LANDING_THEME_STORAGE_KEY,
} from '../landing/landingCopy';

describe('landingExamples: pinned payroll outputs for the public landing flow', () => {
  it('computes the semi-monthly 13-payment example at USD 4000 per month', () => {
    const example = computePaycheckExample(4000, 'semi_monthly');
    assert.equal(example.amountPerCycle, 2000);
    assert.equal(example.payCycle, 'quincenal');
    assert.equal(example.breakdown.annualPaymentsCount, 13);
    assert.equal(example.breakdown.grossPerCycle, 2000);
    assert.equal(example.breakdown.netPerCycle, 1535.77);
    assert.equal(example.breakdown.grossMonthly, 4000);
    assert.equal(example.breakdown.netMonthly, 3071.54);
    assert.equal(example.breakdown.socialSecurityPerCycle, 195);
    assert.equal(example.breakdown.educationalInsurancePerCycle, 25);
    assert.equal(example.breakdown.incomeTaxPerCycle, 244.23);
    assert.equal(example.breakdown.totalDeductionsPerCycle, 464.23);
    assert.equal(example.breakdown.effectiveDeductionPct, 23.21);
    assert.equal(example.breakdown.taxBracket, '25%');
    assert.equal(example.breakdown.annualTaxableBase, 52000);
    assert.equal(example.breakdown.annualIncomeTax, 6350);
    assert.equal(example.breakdown.extraPay?.installmentEstimatedNet, 1073.85);
  });

  it('computes the monthly 12-payment example without a 13th-month installment', () => {
    const example = computePaycheckExample(4000, 'monthly');
    assert.equal(example.amountPerCycle, 4000);
    assert.equal(example.payCycle, 'monthly_12');
    assert.equal(example.breakdown.annualPaymentsCount, 12);
    assert.equal(example.breakdown.netPerCycle, 3097.5);
    assert.equal(example.breakdown.socialSecurityPerCycle, 390);
    assert.equal(example.breakdown.educationalInsurancePerCycle, 50);
    assert.equal(example.breakdown.incomeTaxPerCycle, 462.5);
    assert.equal(example.breakdown.totalDeductionsPerCycle, 902.5);
    assert.equal(example.breakdown.effectiveDeductionPct, 22.56);
    assert.equal(example.breakdown.taxBracket, '15%');
    assert.equal(example.breakdown.annualTaxableBase, 48000);
    assert.equal(example.breakdown.extraPay, null);
  });

  it('clamps sample gross inputs to the published slider range', () => {
    assert.equal(
      computePaycheckExample(0, 'semi_monthly').monthlyGross,
      PAYCHECK_GROSS_MIN,
    );
    assert.equal(
      computePaycheckExample(999999, 'monthly').monthlyGross,
      PAYCHECK_GROSS_MAX,
    );
    assert.equal(
      computePaycheckExample(Number.NaN, 'monthly').monthlyGross,
      PAYCHECK_DEFAULT_MONTHLY_GROSS,
    );
    assert.equal(
      computePaycheckExample(1000, 'semi_monthly').amountPerCycle,
      PAYCHECK_GROSS_MIN / 2,
    );
  });

  it('formats money and percentages for display', () => {
    assert.equal(formatLandingMoney(1535.77, 'USD', 'en'), '$1,535.77');
    assert.equal(formatLandingPercent(23.21, 'en'), '23.21%');
    assert.match(formatLandingPercent(23.2, 'es'), /^23[.,]2\s?%$/);
  });
});

describe('landingExamples: pinned debt payoff outputs for the landing flow', () => {
  it('computes the avalanche example with a 150 dollar extra payment', () => {
    const example = computeDebtExample(150, 'avalanche');
    assert.equal(example.currency, 'USD');
    assert.equal(example.extraMonthlyPayment, 150);
    assert.equal(example.strategy, 'avalanche');
    assert.equal(example.result.monthsToPayoff, 18);
    assert.equal(example.result.monthsSaved, 30);
    assert.equal(example.result.baselineMonths, 48);
    assert.equal(example.result.totalInterestPaid, 684.66);
    assert.equal(example.result.totalPaid, 5084.66);
    assert.equal(example.result.baselineInterest, 2184.46);
    assert.equal(example.result.interestSaved, 1499.8);
    assert.equal(example.result.maxMonthsReached, false);
    assert.equal(example.result.unpaidBalanceAtCap, 0);
    assert.equal(example.result.timeline.length, 49);
    assert.deepEqual(example.result.timeline[0], {
      month: 0,
      remainingBalance: 4400,
      baselineBalance: 4400,
    });
    assert.deepEqual(example.result.timeline[18], {
      month: 18,
      remainingBalance: 0,
      baselineBalance: 3073.83,
    });
    assert.deepEqual(example.result.timeline[48], {
      month: 48,
      remainingBalance: 0,
      baselineBalance: 0,
    });
  });

  it('distinguishes snowball from avalanche on the same sample debts', () => {
    const avalanche = computeDebtExample(150, 'avalanche');
    const snowball = computeDebtExample(150, 'snowball');
    assert.equal(snowball.strategy, 'snowball');
    assert.equal(snowball.result.monthsToPayoff, 19);
    assert.equal(snowball.result.monthsSaved, 29);
    assert.equal(snowball.result.totalInterestPaid, 825.4);
    assert.equal(snowball.result.interestSaved, 1359.06);
    assert.equal(snowball.result.baselineInterest, avalanche.result.baselineInterest);
    assert.notEqual(snowball.result.interestSaved, avalanche.result.interestSaved);
  });

  it('returns zero savings with no extra payment and clamps extra inputs', () => {
    const zero = computeDebtExample(0, 'snowball');
    assert.equal(zero.result.monthsToPayoff, 48);
    assert.equal(zero.result.interestSaved, 0);
    assert.equal(zero.result.monthsSaved, 0);
    assert.equal(DEBT_EXTRA_MIN, 0);
    assert.equal(computeDebtExample(-50, 'avalanche').extraMonthlyPayment, 0);
    assert.equal(computeDebtExample(999, 'avalanche').extraMonthlyPayment, DEBT_EXTRA_MAX);
    assert.equal(
      computeDebtExample(Number.NaN, 'avalanche').extraMonthlyPayment,
      DEBT_DEFAULT_EXTRA,
    );
  });

  it('exposes cap warnings when the balance cannot be paid off within 360 months', () => {
    const stress = computeDebtExample(150, 'avalanche', DEBT_CAP_STRESS_DEBTS);
    assert.equal(stress.result.monthsToPayoff, 360);
    assert.equal(stress.result.maxMonthsReached, true);
    assert.equal(stress.result.unpaidBalanceAtCap, 24419250.92);
    assert.equal(stress.result.baselineMaxMonthsReached, true);
    assert.equal(stress.result.timeline.length, 361);
    assert.ok(stress.result.unpaidBalanceAtCap > 0);
  });
});

describe('landingExamples: pinned envelope alerts and savings goal outputs', () => {
  it('computes the three envelope alerts from sample month transactions', () => {
    const example = computeEnvelopeExample();
    assert.equal(example.period, '2026-12');
    assert.equal(example.currency, 'USD');
    assert.equal(example.alerts.length, 3);

    const [groceries, commute, fun] = example.alerts;
    assert.equal(groceries.category, 'essentials_grocery');
    assert.equal(groceries.spent, 395);
    assert.equal(groceries.remaining, 55);
    assert.equal(groceries.pctUsed, 87.78);
    assert.equal(groceries.alertLevel, 'warning_80');

    assert.equal(commute.category, 'commute_essential');
    assert.equal(commute.spent, 112);
    assert.equal(commute.remaining, 48);
    assert.equal(commute.pctUsed, 70);
    assert.equal(commute.alertLevel, 'ok');

    assert.equal(fun.category, 'fun_fund');
    assert.equal(fun.spent, 134);
    assert.equal(fun.remaining, 0);
    assert.equal(fun.pctUsed, 111.67);
    assert.equal(fun.alertLevel, 'exceeded_100');
  });

  it('ignores income and prior-month rows when computing envelope spending', () => {
    const example = computeEnvelopeExample();
    const groceries = example.alerts.find(
      (alert) => alert.category === 'essentials_grocery',
    );
    assert.ok(groceries);
    assert.equal(groceries?.spent, 395);
    assert.notEqual(groceries?.spent, 2895);
    assert.notEqual(groceries?.spent, 895);
  });

  it('computes savings goal progress and completion', () => {
    const example = computeSavingsGoalExample();
    assert.equal(example.currency, 'USD');
    assert.equal(example.goal.targetAmount, 3000);
    assert.equal(example.goal.currentAmount, 1850);
    assert.equal(example.progress.pctComplete, 61.7);
    assert.equal(example.progress.remaining, 1150);
    assert.equal(example.progress.completed, false);

    const completed = computeSavingsGoalExample({
      id: 'goal_complete',
      title: 'Buffer',
      targetAmount: 1000,
      currentAmount: 1200,
    });
    assert.equal(completed.progress.pctComplete, 100);
    assert.equal(completed.progress.remaining, 0);
    assert.equal(completed.progress.completed, true);
  });
});

function collectStrings(value: unknown, path: string, out: string[]): void {
  if (typeof value === 'string') {
    out.push(`${path}: ${value}`);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((entry, index) =>
      collectStrings(entry, `${path}[${index}]`, out),
    );
    return;
  }
  if (value && typeof value === 'object') {
    for (const [key, entry] of Object.entries(value)) {
      collectStrings(entry, `${path}.${key}`, out);
    }
  }
}

describe('landingCopy: English and Spanish public copy constraints', () => {
  it('defaults to English with the required disclaimer text', () => {
    const en = LANDING_COPY.en;
    assert.match(en.meta.title, /^FinMentor/);
    assert.equal(en.footer.disclaimer, LANDING_ENGLISH_DISCLAIMER);
    assert.ok(
      en.faq.items.some((item) =>
        item.answer.includes(LANDING_ENGLISH_DISCLAIMER),
      ),
    );
  });

  it('keeps ES | EN toggles independent from workspace language storage', () => {
    assert.equal(
      LANDING_LANGUAGE_STORAGE_KEY,
      'finmentor_landing_language',
    );
    assert.notEqual(LANDING_LANGUAGE_STORAGE_KEY, 'finmentor_language');
    assert.ok(LANDING_COPY.en.hero.facts.some((fact) => fact.includes('ES | EN')));
    assert.ok(LANDING_COPY.es.hero.facts.some((fact) => fact.includes('ES | EN')));
  });

  it('keeps landing theme storage separate from workspace theme storage', () => {
    assert.equal(LANDING_THEME_STORAGE_KEY, 'finmentor_landing_theme');
    assert.notEqual(LANDING_THEME_STORAGE_KEY, 'finmentor_theme');
    assert.notEqual(LANDING_THEME_STORAGE_KEY, LANDING_LANGUAGE_STORAGE_KEY);
    assert.equal(LANDING_DEFAULT_THEME, 'dark');
    assert.ok(LANDING_COPY.en.header.themeLabel.length > 0);
    assert.ok(LANDING_COPY.es.header.themeLabel.length > 0);
  });

  it('uses only safe internal app routes for landing links', () => {
    for (const href of Object.values(LANDING_LINKS)) {
      assert.ok(
        href.startsWith('/') || href.startsWith('#'),
        `unexpected landing link ${href}`,
      );
      assert.ok(
        !href.startsWith('//'),
        `protocol-relative links are not allowed: ${href}`,
      );
    }
    assert.equal(LANDING_LINKS.demo, '/app?autostart=1');
    assert.equal(LANDING_LINKS.tutor, '/tutor?autostart=1');
    assert.equal(LANDING_LINKS.privacy, '/privacy');
  });

  it('uses no CSV/JSON/schema/payload jargon or em/en dashes in ES or EN copy', () => {
    for (const lang of ['en', 'es'] as const) {
      const strings: string[] = [];
      collectStrings(LANDING_COPY[lang], lang, strings);
      for (const entry of strings) {
        assert.ok(
          !/(csv|json|schema|payload)/i.test(entry),
          `forbidden jargon in ${entry}`,
        );
        assert.ok(!/[\u2013\u2014]/.test(entry), `em/en dash in ${entry}`);
        const value = entry.slice(entry.indexOf(': ') + 2);
        assert.ok(value.trim().length > 0, `empty landing copy in ${entry}`);
      }
    }
  });

  it('labels the live example as illustrative in both languages', () => {
    assert.match(LANDING_COPY.en.flows.exampleBadge, /example/i);
    assert.match(LANDING_COPY.en.paycheck.exampleNote, /example/i);
    assert.match(LANDING_COPY.es.flows.exampleBadge, /ejemplo/i);
    assert.match(LANDING_COPY.es.paycheck.exampleNote, /ejemplo/i);
  });
});
