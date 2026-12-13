import {describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {
  applyCountrySelectionToProfile,
  buildPayrollSettings,
  computeExtraPaySummary,
  computePanamaAnnualIsr,
  computePayrollBreakdown,
  computePayrollFromGrossMonthly,
  computeThirteenthMonthBreakdown,
  COUNTRY_PRESET_ORDER,
  getCountryPayrollPreset,
  getCountryPayrollUiCopy,
  getDefaultPayrollConfig,
  getDefaultPayrollConfigForCountry,
  roundCents,
  sanitizePayrollConfig,
  solveGrossMonthlyFromNetMonthly,
  type PayrollConfig,
} from './payrollService';
import type {AnnualPaymentsCount, CountryPresetCode, CurrencyCode, LanguageCode, UserProfile} from '../types/finance';

function assertAllFinite(record: object, label: string): void {
  for (const [key, value] of Object.entries(record)) {
    if (typeof value === 'number') {
      assert.ok(Number.isFinite(value), `${label}.${key} must be finite, got ${value}`);
    } else if (value && typeof value === 'object') {
      assertAllFinite(value, `${label}.${key}`);
    }
  }
}

describe('payrollService — Panama salaried reference math', () => {
  const paDefaults = getDefaultPayrollConfig('es-PA');

  it('B/. 800/month: applies 0% ISR, 9.75% CSS, 1.25% Seguro Educativo', () => {
    const res = computePayrollFromGrossMonthly(800, 'quincenal', paDefaults);
    assertAllFinite(res, 'pa800');
    assert.equal(res.annualPaymentsCount, 13);
    assert.equal(res.annualTaxableBase, 10400);
    assert.equal(res.taxBracket, '0%');
    assert.equal(res.annualIncomeTax, 0);
    assert.equal(res.incomeTaxMonthly, 0);
    assert.equal(res.socialSecurityMonthly, 78);
    assert.equal(res.educationalInsuranceMonthly, 10);
    assert.equal(res.totalDeductionsMonthly, 88);
    assert.equal(res.netMonthly, 712);
    assert.equal(res.grossPerCycle, 400);
    assert.equal(res.netPerCycle, 356);
    assert.equal(res.deductionsCapped, false);
  });

  it('B/. 1,500/month: enters 15% ISR tier over 13 annual payments', () => {
    const res = computePayrollFromGrossMonthly(1500, 'quincenal', paDefaults);
    assertAllFinite(res, 'pa1500');
    assert.equal(res.annualTaxableBase, 19500);
    assert.equal(res.taxBracket, '15%');
    assert.equal(res.annualIncomeTax, 1275); // (19,500 - 11,000) * 15%
    assert.equal(res.socialSecurityMonthly, 146.25);
    assert.equal(res.educationalInsuranceMonthly, 18.75);
    assert.equal(res.incomeTaxMonthly, 98.08); // 1,275 / 13 = 98.0769...
    assert.equal(res.totalDeductionsMonthly, 263.08);
    assert.equal(res.netMonthly, 1236.92);
    assert.equal(res.grossPerCycle, 750);
    assert.equal(res.netPerCycle, 618.46);
  });

  it('B/. 4,500/month: enters 25% ISR tier over 13 annual payments', () => {
    const res = computePayrollFromGrossMonthly(4500, 'monthly_12', paDefaults);
    assertAllFinite(res, 'pa4500');
    assert.equal(res.annualTaxableBase, 58500);
    assert.equal(res.taxBracket, '25%');
    assert.equal(res.annualIncomeTax, 7975); // 5,850 + (58,500 - 50,000) * 25%
    assert.equal(res.socialSecurityMonthly, 438.75);
    assert.equal(res.educationalInsuranceMonthly, 56.25);
    assert.equal(res.incomeTaxMonthly, 613.46); // 7,975 / 13 = 613.4615...
    assert.equal(res.totalDeductionsMonthly, 1108.46);
    assert.equal(res.netMonthly, 3391.54);
  });

  it('B/. 0/month: produces zero values with no NaN or Infinity in both directions', () => {
    const fromGross = computePayrollFromGrossMonthly(0, 'quincenal', paDefaults);
    assertAllFinite(fromGross, 'zeroGross');
    assert.equal(fromGross.grossMonthly, 0);
    assert.equal(fromGross.netMonthly, 0);
    assert.equal(fromGross.totalDeductionsMonthly, 0);
    assert.equal(fromGross.effectiveDeductionPct, 0);
    assert.equal(fromGross.isReachable, true);

    const fromNet = solveGrossMonthlyFromNetMonthly(0, 'quincenal', paDefaults);
    assertAllFinite(fromNet, 'zeroNet');
    assert.equal(fromNet.grossMonthly, 0);
    assert.equal(fromNet.netMonthly, 0);
    assert.equal(fromNet.isReachable, true);

    const isrZero = computePanamaAnnualIsr(-500);
    assert.equal(isrZero.annualTax, 0);
    assert.equal(isrZero.bracket, '0%');
  });

  it('Décimo tercer mes: deducts 7.25% CSS and keeps Seguro Educativo strictly exempt (0)', () => {
    const decimo800 = computeThirteenthMonthBreakdown(800, paDefaults);
    assert.equal(decimo800.annualGross, 800);
    assert.equal(decimo800.annualSocialSecurity, 58); // 800 * 7.25%
    assert.equal(decimo800.annualEducationalInsurance, 0);
    assert.equal(decimo800.installmentEducationalInsurance, 0);
    assert.equal(decimo800.annualIncomeTaxShare, 0);
    assert.equal(decimo800.annualNet, 742);
    assert.equal(decimo800.installmentGross, 266.67);
    assert.equal(decimo800.installmentSocialSecurity, 19.33);
    assert.equal(decimo800.installmentNet, 247.33);

    const decimo1500 = computeThirteenthMonthBreakdown(1500, paDefaults);
    assert.equal(decimo1500.annualSocialSecurity, 108.75); // 1,500 * 7.25%
    assert.equal(decimo1500.annualEducationalInsurance, 0);
    assert.equal(decimo1500.installmentEducationalInsurance, 0);
    assert.equal(decimo1500.annualIncomeTaxShare, 98.08);
    assert.equal(decimo1500.annualNet, 1293.17);
  });

  it('applies custom fixed (monthly) and percentage extra deductions and caps when exceeding gross', () => {
    const withExtras: PayrollConfig = {
      ...paDefaults,
      extraDeductions: [
        {id: 'd1', label: 'Seguro privado', type: 'fixed', value: 65},
        {id: 'd2', label: 'Ahorro cooperativa', type: 'percent', value: 5},
      ],
    };
    const normal = computePayrollFromGrossMonthly(1000, 'quincenal', withExtras);
    assert.equal(normal.extraFixedMonthly, 65);
    assert.equal(normal.extraPercentMonthly, 50);
    assert.equal(normal.extraDeductionsMonthly, 115);
    assert.equal(normal.deductionsCapped, false);
    assert.equal(normal.overflowMonthly, 0);

    const excessive: PayrollConfig = {
      ...paDefaults,
      extraDeductions: [
        {id: 'd1', label: 'Préstamo planilla', type: 'fixed', value: 900},
        {id: 'd2', label: 'Pensión', type: 'percent', value: 20},
      ],
    };
    const capped = computePayrollFromGrossMonthly(800, 'quincenal', excessive);
    assertAllFinite(capped, 'capped');
    assert.equal(capped.deductionsCapped, true);
    assert.equal(capped.totalDeductionsMonthly, 800);
    assert.equal(capped.netMonthly, 0);
    assert.equal(capped.netPerCycle, 0);
    assert.ok(capped.overflowMonthly > 0);
    assert.equal(capped.effectiveDeductionPct, 100);
  });

  it('flags unreachable target net when percentage deductions reach 100%', () => {
    const impossible: PayrollConfig = {
      ...paDefaults,
      extraDeductions: [{id: 'd1', label: 'Retención total', type: 'percent', value: 90}],
    };
    const res = solveGrossMonthlyFromNetMonthly(500, 'quincenal', impossible);
    assertAllFinite(res, 'unreachable');
    assert.equal(res.isReachable, false);
    assert.equal(res.netMonthly, 0);
  });

  it('round-trips Gross -> Net -> Gross within 0.01 across all Panama ISR tiers and extras', () => {
    const samples = [650, 800, 846.15, 1100, 1500, 2750, 3846.15, 4500, 6200];
    for (const gross of samples) {
      const forward = computePayrollFromGrossMonthly(gross, 'monthly_12', paDefaults);
      const inverse = solveGrossMonthlyFromNetMonthly(forward.netMonthly, 'monthly_12', paDefaults);
      const diff = roundCents(Math.abs(inverse.grossMonthly - gross));
      assert.ok(
        diff <= 0.01,
        `Round-trip mismatch for B/. ${gross}: net=${forward.netMonthly}, recovered=${inverse.grossMonthly}, diff=${diff}`,
      );
    }

    // Sweep broad continuous grid across 0%, 15%, and 25% Panama brackets
    for (let cents = 0; cents <= 800000; cents += 3713) {
      const gross = cents / 100;
      const forward = computePayrollFromGrossMonthly(gross, 'monthly_12', paDefaults);
      const inverse = solveGrossMonthlyFromNetMonthly(forward.netMonthly, 'monthly_12', paDefaults);
      const diff = roundCents(Math.abs(inverse.grossMonthly - gross));
      assert.ok(
        diff <= 0.01,
        `Sweep mismatch for B/. ${gross}: net=${forward.netMonthly}, recovered=${inverse.grossMonthly}, diff=${diff}`,
      );
    }

    const withExtras: PayrollConfig = {
      ...paDefaults,
      extraDeductions: [
        {id: 'e1', label: 'Seguro colectivo', type: 'fixed', value: 45},
        {id: 'e2', label: 'Fondo jubilación', type: 'percent', value: 4},
      ],
    };
    for (const gross of [900, 1600, 4800]) {
      const forward = computePayrollFromGrossMonthly(gross, 'quincenal', withExtras);
      const inverse = solveGrossMonthlyFromNetMonthly(forward.netMonthly, 'quincenal', withExtras);
      const diff = roundCents(Math.abs(inverse.grossMonthly - gross));
      assert.ok(
        diff <= 0.01,
        `Extras round-trip mismatch for B/. ${gross}: net=${forward.netMonthly}, recovered=${inverse.grossMonthly}, diff=${diff}`,
      );
    }

    const built = buildPayrollSettings(750, 'gross', 'quincenal', paDefaults);
    assert.equal(built.settings.grossPerCycle, 750);
    assert.equal(built.settings.netPerCycle, 618.46);
    const reverseBuilt = computePayrollBreakdown(built.settings.netPerCycle, 'net', 'quincenal', paDefaults);
    assert.ok(roundCents(Math.abs(reverseBuilt.grossPerCycle - 750)) <= 0.01);
  });
});

describe('payrollService — global country presets (Phase 2.5)', () => {
  const PANAMA_LEAK_PATTERN =
    /\bcss\b|seguro educativo|educational insurance|13 partidas|d[eé]cimo tercer|13th-month|panam[aá]/i;

  function makePanamaProfile(language: LanguageCode = 'es'): UserProfile {
    const paConfig: PayrollConfig = {
      ...getDefaultPayrollConfigForCountry('PA'),
      socialSecurityPct: 10.5, // custom tweak to ensure non-destructive switching keeps user data
      extraDeductions: [
        {id: 'ext_health', label: 'Seguro privado', type: 'fixed', value: 40},
        {id: 'ext_coop', label: 'Cooperativa', type: 'percent', value: 3},
      ],
    };
    const built = buildPayrollSettings(750, 'gross', 'quincenal', paConfig);
    return {
      id: 'user_test_pa',
      name: 'Test User',
      roleLabel: 'Employee',
      language,
      mode: 'salaried',
      region: 'es-PA',
      countryCode: 'PA',
      currency: 'USD',
      payCycle: 'quincenal',
      householdSize: 2,
      age: 30,
      incomePerCycle: built.settings.netPerCycle,
      payroll: built.settings,
      liquidSavings: 1200,
      businessTaxReserveRate: 0,
      gigInputs: {grossMonthly: 0, fuelMonthly: 0, maintenanceMonthly: 0, platformFeePct: 0},
      privacySettings: {localOnly: true, aiEnabled: false},
      tourCompleted: true,
    };
  }

  it('exposes all 10 required country presets in order', () => {
    assert.deepEqual(COUNTRY_PRESET_ORDER, [
      'PA',
      'MX',
      'CO',
      'BR',
      'AR',
      'UY',
      'ES',
      'US',
      'EU',
      'CUSTOM',
    ]);
  });

  it('never leaks Panama-specific labels in any non-Panama preset across es and en', () => {
    const nonPanama = COUNTRY_PRESET_ORDER.filter((c) => c !== 'PA');
    const langs: LanguageCode[] = ['es', 'en'];
    const counts: AnnualPaymentsCount[] = [12, 13, 14];

    for (const code of nonPanama) {
      for (const lang of langs) {
        for (const count of counts) {
          const copy = getCountryPayrollUiCopy(code, count, lang, '24,000');
          assert.equal(copy.supportsProgressivePanamaIsr, false, `${code} must not allow Panama progressive ISR`);
          assert.equal(copy.extraPayDeductionLabel, null, `${code} must hide Panama 13th-month deduction field`);
          const combined = [
            copy.countryLabel,
            copy.primaryDeduction,
            copy.secondaryDeduction ?? '',
            copy.incomeTax,
            copy.extraPayName,
            copy.extraPaySchedule,
            copy.disclaimer,
            copy.annualBaseNote,
            ...copy.annualPaymentsOptions.map((o) => o.label),
          ].join(' | ');
          assert.doesNotMatch(
            combined,
            PANAMA_LEAK_PATTERN,
            `Panama leakage detected for ${code} (${lang}, ${count} pays): ${combined}`,
          );
        }
      }
    }
  });

  it('provides culturally familiar labels for each non-Panama country preset', () => {
    const esCopy = (code: CountryPresetCode) =>
      getCountryPayrollUiCopy(code, getCountryPayrollPreset(code).defaultAnnualPayments, 'es', '10,000');

    assert.match(esCopy('MX').primaryDeduction, /IMSS/i);
    assert.match(esCopy('MX').extraPayName, /Aguinaldo/i);
    assert.equal(esCopy('MX').secondaryDeduction, null);

    assert.match(esCopy('CO').primaryDeduction, /salud/i);
    assert.match(esCopy('CO').secondaryDeduction ?? '', /pensi[oó]n/i);
    assert.match(esCopy('CO').extraPayName, /Prima/i);

    assert.match(esCopy('BR').primaryDeduction, /INSS/i);
    assert.match(esCopy('BR').extraPayName, /13\.º salario/i);
    assert.equal(esCopy('BR').secondaryDeduction, null);

    assert.match(esCopy('AR').extraPayName, /Aguinaldo/i);
    assert.match(esCopy('AR').secondaryDeduction ?? '', /Obra social/i);

    assert.match(esCopy('UY').primaryDeduction, /BPS/i);
    assert.match(esCopy('UY').secondaryDeduction ?? '', /FONASA/i);
    assert.match(esCopy('UY').extraPayName, /Aguinaldo/i);

    assert.match(esCopy('ES').incomeTax, /IRPF/i);
    assert.match(esCopy('ES').extraPayName, /14 pagas/i);
    assert.equal(esCopy('ES').annualPayments, 14);

    assert.match(esCopy('US').primaryDeduction, /FICA/i);
    assert.equal(esCopy('US').annualPayments, 12);
  });

  it('switches from PA to every other country non-destructively without touching language', () => {
    const expected: Array<{
      code: CountryPresetCode;
      currency: CurrencyCode;
      annualPayments: AnnualPaymentsCount;
      lang: LanguageCode;
      customCurrency?: CurrencyCode;
      customAnnualPayments?: AnnualPaymentsCount;
    }> = [
      {code: 'MX', currency: 'MXN', annualPayments: 13, lang: 'en'},
      {code: 'CO', currency: 'COP', annualPayments: 13, lang: 'es'},
      {code: 'BR', currency: 'BRL', annualPayments: 13, lang: 'en'},
      {code: 'AR', currency: 'ARS', annualPayments: 13, lang: 'es'},
      {code: 'UY', currency: 'UYU', annualPayments: 13, lang: 'es'},
      {code: 'ES', currency: 'EUR', annualPayments: 14, lang: 'en'},
      {code: 'US', currency: 'USD', annualPayments: 12, lang: 'es'},
      {code: 'EU', currency: 'EUR', annualPayments: 12, lang: 'es'},
      {code: 'CUSTOM', currency: 'CLP', annualPayments: 14, lang: 'es', customCurrency: 'CLP', customAnnualPayments: 14},
      {code: 'CUSTOM', currency: 'GBP', annualPayments: 12, lang: 'en', customCurrency: 'GBP', customAnnualPayments: 12},
    ];

    for (const tc of expected) {
      const start = makePanamaProfile(tc.lang);

      // Step 1: Switch country without opting into new payroll preset
      const deferred = applyCountrySelectionToProfile(start, tc.code, {
        applyPayrollPreset: false,
        customCurrency: tc.customCurrency,
        customAnnualPayments: tc.customAnnualPayments,
      });
      assert.equal(deferred.profile.language, tc.lang, `Language mutated when switching to ${tc.code}`);
      assert.equal(deferred.profile.countryCode, tc.code);
      assert.equal(deferred.profile.currency, tc.currency);
      assert.equal(deferred.shouldPromptPayrollPreset, true, `Expected opt-in prompt for ${tc.code}`);
      assert.equal(deferred.profile.payroll?.socialSecurityPct, 10.5, 'Existing payroll rate was erased without opt-in');
      assert.equal(deferred.profile.payroll?.extraDeductions.length, 2, 'Extra deductions were erased without opt-in');

      // Step 2: Apply the new country template while preserving personal extraDeductions
      const applied = applyCountrySelectionToProfile(deferred.profile, tc.code, {
        applyPayrollPreset: true,
        customCurrency: tc.customCurrency,
        customAnnualPayments: tc.customAnnualPayments,
      });
      assert.equal(applied.profile.language, tc.lang);
      assert.equal(applied.profile.currency, tc.currency);
      assert.equal(applied.shouldPromptPayrollPreset, false);
      assert.equal(applied.profile.payroll?.countryCode, tc.code);
      assert.equal(applied.profile.payroll?.annualPaymentsCount, tc.annualPayments);
      assert.equal(applied.profile.payroll?.useProgressivePanamaIsr, false);
      assert.equal(applied.profile.payroll?.thirteenthSocialSecurityPct, 0);
      assert.deepEqual(
        applied.profile.payroll?.extraDeductions.map((d) => ({label: d.label, type: d.type, value: d.value})),
        [
          {label: 'Seguro privado', type: 'fixed', value: 40},
          {label: 'Cooperativa', type: 'percent', value: 3},
        ],
      );

      // Verify calculations stay finite and use flat tax mode (never Panama progressive tiers)
      const calc = computePayrollFromGrossMonthly(3000, applied.profile.payCycle, applied.profile.payroll!);
      assertAllFinite(calc, `calc_${tc.code}`);
      assert.equal(calc.taxBracket, 'flat');
      const extra = computeExtraPaySummary(3000, applied.profile.payCycle, applied.profile.payroll!);
      if (tc.annualPayments === 12) {
        assert.equal(extra, null);
      } else {
        assert.ok(extra !== null && extra.extraMonths === tc.annualPayments - 12);
      }
    }
  });

  it('strips Panama progressive flags whenever sanitizing a non-Panama payroll config', () => {
    const sanitized = sanitizePayrollConfig(
      {
        countryCode: 'MX',
        useProgressivePanamaIsr: true,
        thirteenthSocialSecurityPct: 7.25,
        annualPaymentsCount: 13,
      },
      'es-PA',
      'MX',
    );
    assert.equal(sanitized.countryCode, 'MX');
    assert.equal(sanitized.useProgressivePanamaIsr, false);
    assert.equal(sanitized.thirteenthSocialSecurityPct, 0);
  });
});

