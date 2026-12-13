import type {
  AnnualPaymentsCount,
  CountryPresetCode,
  CurrencyCode,
  LanguageCode,
  LocalizedText,
  PayCycle,
  PayrollExtraDeduction,
  PayrollInputMode,
  PayrollSettings,
  RegionCode,
  UserProfile,
} from '../types/finance';

export type PayrollConfig = Omit<PayrollSettings, 'inputMode' | 'grossPerCycle' | 'netPerCycle'>;

export interface AnnualPaymentOption {
  count: AnnualPaymentsCount;
  label: LocalizedText;
}

export interface CountryPayrollLabels {
  primaryDeduction: LocalizedText;
  secondaryDeduction: LocalizedText | null;
  incomeTax: LocalizedText;
  extraPayName: LocalizedText;
  extraPaySchedule: LocalizedText;
  extraPayInstallments: 1 | 2 | 3;
  /** Only populated for Panama (CSS rate on 13th month). Null hides the field for every other country. */
  extraPayDeductionLabel: LocalizedText | null;
  disclaimer: LocalizedText;
  annualPaymentsOptions: AnnualPaymentOption[];
}

export interface CountryPayrollPreset {
  code: CountryPresetCode;
  region: RegionCode;
  countryLabel: LocalizedText;
  shortLabel: LocalizedText;
  defaultCurrency: CurrencyCode;
  allowCustomCurrency: boolean;
  defaultPayCycle: PayCycle;
  defaultAnnualPayments: AnnualPaymentsCount;
  groceryBenchmarkPerPersonMonthly: number;
  /** Strictly true only for Panama. Progressive tiers never apply to other country presets. */
  supportsProgressivePanamaIsr: boolean;
  labels: CountryPayrollLabels;
  defaults: PayrollConfig;
}

export interface SupportedCurrencyOption {
  code: CurrencyCode;
  label: LocalizedText;
}

export const SUPPORTED_CURRENCIES: SupportedCurrencyOption[] = [
  {code: 'USD', label: {es: 'USD — Dólar estadounidense', en: 'USD — US Dollar'}},
  {code: 'EUR', label: {es: 'EUR — Euro', en: 'EUR — Euro'}},
  {code: 'MXN', label: {es: 'MXN — Peso mexicano', en: 'MXN — Mexican Peso'}},
  {code: 'COP', label: {es: 'COP — Peso colombiano', en: 'COP — Colombian Peso'}},
  {code: 'BRL', label: {es: 'BRL — Real brasileño', en: 'BRL — Brazilian Real'}},
  {code: 'ARS', label: {es: 'ARS — Peso argentino', en: 'ARS — Argentine Peso'}},
  {code: 'UYU', label: {es: 'UYU — Peso uruguayo', en: 'UYU — Uruguayan Peso'}},
  {code: 'CLP', label: {es: 'CLP — Peso chileno', en: 'CLP — Chilean Peso'}},
  {code: 'PEN', label: {es: 'PEN — Sol peruano', en: 'PEN — Peruvian Sol'}},
  {code: 'GBP', label: {es: 'GBP — Libra esterlina', en: 'GBP — British Pound'}},
];

const GENERIC_ESTIMATE_DISCLAIMER: LocalizedText = {
  es: 'Tasas referenciales simples y editables (no sustituyen un cálculo fiscal oficial ni cubren impuestos de independientes o cuota patronal). Ajústalas a tu propio recibo de pago o ingresa directo tu salario neto.',
  en: 'Simple, editable reference rates (not an official tax calculation; excludes self-employed and employer taxes). Adjust them to match your own payslip or enter your take-home pay directly.',
};

export const COUNTRY_PRESET_ORDER: CountryPresetCode[] = [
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
];

export const COUNTRY_PAYROLL_PRESETS: Record<CountryPresetCode, CountryPayrollPreset> = {
  PA: {
    code: 'PA',
    region: 'es-PA',
    countryLabel: {es: 'Panamá', en: 'Panama'},
    shortLabel: {es: 'Panamá', en: 'Panama'},
    defaultCurrency: 'USD',
    allowCustomCurrency: false,
    defaultPayCycle: 'quincenal',
    defaultAnnualPayments: 13,
    groceryBenchmarkPerPersonMonthly: 185,
    supportsProgressivePanamaIsr: true,
    labels: {
      primaryDeduction: {es: 'Seguro Social — CSS', en: 'Social Security (CSS)'},
      secondaryDeduction: {es: 'Seguro Educativo', en: 'Educational Insurance'},
      incomeTax: {es: 'Impuesto sobre la renta (ISR)', en: 'Income tax (ISR)'},
      extraPayName: {es: 'Décimo tercer mes', en: '13th-month bonus'},
      extraPaySchedule: {
        es: '3 partidas: abril, agosto y diciembre',
        en: '3 installments: April, August & December',
      },
      extraPayInstallments: 3,
      extraPayDeductionLabel: {es: 'CSS del décimo', en: '13th-month CSS'},
      disclaimer: {
        es: 'Tasas referenciales editables para asalariados en Panamá (no aplican a independientes ni a la cuota patronal de una empresa). Puedes ajustar cada porcentaje según tu talonario.',
        en: 'Editable reference rates for salaried employees in Panama (does not cover self-employed taxes or employer contributions). Adjust any percentage to match your payslip.',
      },
      annualPaymentsOptions: [
        {count: 13, label: {es: '13 partidas (con décimo)', en: '13 payments (with 13th month)'}},
        {count: 12, label: {es: '12 pagos (sin décimo)', en: '12 payments (no 13th month)'}},
      ],
    },
    defaults: {
      countryCode: 'PA',
      annualPaymentsCount: 13,
      includeThirteenthMonth: true,
      socialSecurityPct: 9.75,
      thirteenthSocialSecurityPct: 7.25,
      educationalInsurancePct: 1.25,
      useProgressivePanamaIsr: true,
      flatIncomeTaxPct: 0,
      extraDeductions: [],
    },
  },
  MX: {
    code: 'MX',
    region: 'es-419',
    countryLabel: {es: 'México', en: 'Mexico'},
    shortLabel: {es: 'México', en: 'Mexico'},
    defaultCurrency: 'MXN',
    allowCustomCurrency: false,
    defaultPayCycle: 'quincenal',
    defaultAnnualPayments: 13,
    groceryBenchmarkPerPersonMonthly: 2900,
    supportsProgressivePanamaIsr: false,
    labels: {
      primaryDeduction: {es: 'IMSS (seguridad social)', en: 'IMSS (social security)'},
      secondaryDeduction: null,
      incomeTax: {es: 'ISR (retención estimada)', en: 'Income tax — ISR (est.)'},
      extraPayName: {es: 'Aguinaldo', en: 'Year-end bonus (Aguinaldo)'},
      extraPaySchedule: {
        es: '1 pago anual en diciembre (mínimo legal en México: 15 días de salario; ajústalo a tu contrato)',
        en: '1 yearly payout in December (statutory minimum in Mexico is 15 days of pay; adjust to your contract)',
      },
      extraPayInstallments: 1,
      extraPayDeductionLabel: null,
      disclaimer: GENERIC_ESTIMATE_DISCLAIMER,
      annualPaymentsOptions: [
        {count: 12, label: {es: '12 pagas al año', en: '12 payments/yr'}},
        {count: 13, label: {es: '13 pagas (con aguinaldo)', en: '13 payments (with Aguinaldo)'}},
      ],
    },
    defaults: {
      countryCode: 'MX',
      annualPaymentsCount: 13,
      includeThirteenthMonth: true,
      socialSecurityPct: 2.5,
      thirteenthSocialSecurityPct: 0,
      educationalInsurancePct: 0,
      useProgressivePanamaIsr: false,
      flatIncomeTaxPct: 12,
      extraDeductions: [],
    },
  },
  CO: {
    code: 'CO',
    region: 'es-419',
    countryLabel: {es: 'Colombia', en: 'Colombia'},
    shortLabel: {es: 'Colombia', en: 'Colombia'},
    defaultCurrency: 'COP',
    allowCustomCurrency: false,
    defaultPayCycle: 'quincenal',
    defaultAnnualPayments: 13,
    groceryBenchmarkPerPersonMonthly: 650000,
    supportsProgressivePanamaIsr: false,
    labels: {
      primaryDeduction: {es: 'Aporte a salud', en: 'Health contribution'},
      secondaryDeduction: {es: 'Aporte a pensión', en: 'Pension contribution'},
      incomeTax: {es: 'Retención en la fuente', en: 'Withholding tax (Retefuente)'},
      extraPayName: {es: 'Prima de servicios', en: 'Service bonus (Prima)'},
      extraPaySchedule: {
        es: '2 pagos al año: junio y diciembre',
        en: '2 payouts per year: June & December',
      },
      extraPayInstallments: 2,
      extraPayDeductionLabel: null,
      disclaimer: GENERIC_ESTIMATE_DISCLAIMER,
      annualPaymentsOptions: [
        {count: 12, label: {es: '12 pagas (salario integral)', en: '12 payments (all-inclusive)'}},
        {count: 13, label: {es: '13 pagas (con prima)', en: '13 payments (with Prima)'}},
      ],
    },
    defaults: {
      countryCode: 'CO',
      annualPaymentsCount: 13,
      includeThirteenthMonth: true,
      socialSecurityPct: 4,
      thirteenthSocialSecurityPct: 0,
      educationalInsurancePct: 4,
      useProgressivePanamaIsr: false,
      flatIncomeTaxPct: 5,
      extraDeductions: [],
    },
  },
  BR: {
    code: 'BR',
    region: 'es-419',
    countryLabel: {es: 'Brasil', en: 'Brazil'},
    shortLabel: {es: 'Brasil', en: 'Brazil'},
    defaultCurrency: 'BRL',
    allowCustomCurrency: false,
    defaultPayCycle: 'monthly_12',
    defaultAnnualPayments: 13,
    groceryBenchmarkPerPersonMonthly: 850,
    supportsProgressivePanamaIsr: false,
    labels: {
      primaryDeduction: {es: 'INSS (seguridad social)', en: 'INSS (social security)'},
      secondaryDeduction: null,
      incomeTax: {es: 'IRRF (impuesto a la renta)', en: 'Income tax (IRRF)'},
      extraPayName: {es: '13.º salario', en: 'Year-end salary (13.º salário)'},
      extraPaySchedule: {
        es: '2 cuotas habituales: noviembre y diciembre',
        en: '2 typical installments: November & December',
      },
      extraPayInstallments: 2,
      extraPayDeductionLabel: null,
      disclaimer: GENERIC_ESTIMATE_DISCLAIMER,
      annualPaymentsOptions: [
        {count: 12, label: {es: '12 pagas al año', en: '12 payments/yr'}},
        {count: 13, label: {es: '13 pagas (13.º salario)', en: '13 payments (13.º salário)'}},
      ],
    },
    defaults: {
      countryCode: 'BR',
      annualPaymentsCount: 13,
      includeThirteenthMonth: true,
      socialSecurityPct: 9,
      thirteenthSocialSecurityPct: 0,
      educationalInsurancePct: 0,
      useProgressivePanamaIsr: false,
      flatIncomeTaxPct: 10,
      extraDeductions: [],
    },
  },
  AR: {
    code: 'AR',
    region: 'es-419',
    countryLabel: {es: 'Argentina', en: 'Argentina'},
    shortLabel: {es: 'Argentina', en: 'Argentina'},
    defaultCurrency: 'ARS',
    allowCustomCurrency: false,
    defaultPayCycle: 'monthly_12',
    defaultAnnualPayments: 13,
    groceryBenchmarkPerPersonMonthly: 180000,
    supportsProgressivePanamaIsr: false,
    labels: {
      primaryDeduction: {es: 'Jubilación y ley 19.032', en: 'Pension & social fund'},
      secondaryDeduction: {es: 'Obra social', en: 'Health plan (Obra social)'},
      incomeTax: {es: 'Impuesto a las Ganancias', en: 'Income tax (Ganancias)'},
      extraPayName: {es: 'Aguinaldo (SAC)', en: 'Annual bonus (Aguinaldo / SAC)'},
      extraPaySchedule: {
        es: '2 medios aguinaldos al año: junio y diciembre',
        en: '2 half-month payouts: June & December',
      },
      extraPayInstallments: 2,
      extraPayDeductionLabel: null,
      disclaimer: GENERIC_ESTIMATE_DISCLAIMER,
      annualPaymentsOptions: [
        {count: 12, label: {es: '12 pagas al año', en: '12 payments/yr'}},
        {count: 13, label: {es: '13 pagas (con aguinaldo)', en: '13 payments (with Aguinaldo)'}},
      ],
    },
    defaults: {
      countryCode: 'AR',
      annualPaymentsCount: 13,
      includeThirteenthMonth: true,
      socialSecurityPct: 14,
      thirteenthSocialSecurityPct: 0,
      educationalInsurancePct: 3,
      useProgressivePanamaIsr: false,
      flatIncomeTaxPct: 0,
      extraDeductions: [],
    },
  },
  UY: {
    code: 'UY',
    region: 'es-419',
    countryLabel: {es: 'Uruguay', en: 'Uruguay'},
    shortLabel: {es: 'Uruguay', en: 'Uruguay'},
    defaultCurrency: 'UYU',
    allowCustomCurrency: false,
    defaultPayCycle: 'monthly_12',
    defaultAnnualPayments: 13,
    groceryBenchmarkPerPersonMonthly: 9500,
    supportsProgressivePanamaIsr: false,
    labels: {
      primaryDeduction: {es: 'Aporte jubilatorio (BPS)', en: 'Pension contribution (BPS)'},
      secondaryDeduction: {es: 'FONASA y FRL', en: 'Health fund (FONASA / FRL)'},
      incomeTax: {es: 'IRPF (retención estimada)', en: 'Income tax (IRPF)'},
      extraPayName: {es: 'Aguinaldo', en: 'Annual bonus (Aguinaldo)'},
      extraPaySchedule: {
        es: '2 medios aguinaldos al año: junio y diciembre',
        en: '2 half-month payouts: June & December',
      },
      extraPayInstallments: 2,
      extraPayDeductionLabel: null,
      disclaimer: GENERIC_ESTIMATE_DISCLAIMER,
      annualPaymentsOptions: [
        {count: 12, label: {es: '12 pagas al año', en: '12 payments/yr'}},
        {count: 13, label: {es: '13 pagas (con aguinaldo)', en: '13 payments (with Aguinaldo)'}},
      ],
    },
    defaults: {
      countryCode: 'UY',
      annualPaymentsCount: 13,
      includeThirteenthMonth: true,
      socialSecurityPct: 15,
      thirteenthSocialSecurityPct: 0,
      educationalInsurancePct: 4.6,
      useProgressivePanamaIsr: false,
      flatIncomeTaxPct: 5,
      extraDeductions: [],
    },
  },
  ES: {
    code: 'ES',
    region: 'es-ES',
    countryLabel: {es: 'España', en: 'Spain'},
    shortLabel: {es: 'España', en: 'Spain'},
    defaultCurrency: 'EUR',
    allowCustomCurrency: false,
    defaultPayCycle: 'monthly_14',
    defaultAnnualPayments: 14,
    groceryBenchmarkPerPersonMonthly: 230,
    supportsProgressivePanamaIsr: false,
    labels: {
      primaryDeduction: {es: 'Seguridad Social', en: 'Social Security'},
      secondaryDeduction: null,
      incomeTax: {es: 'IRPF (retención estimada)', en: 'Income tax (IRPF)'},
      extraPayName: {es: 'Pagas extras (14 pagas)', en: 'Extra payouts (14 payments)'},
      extraPaySchedule: {
        es: '2 pagas extras al año: verano y Navidad (o prorrateadas en 12)',
        en: '2 extra payments per year: summer & winter (or prorated across 12)',
      },
      extraPayInstallments: 2,
      extraPayDeductionLabel: null,
      disclaimer: GENERIC_ESTIMATE_DISCLAIMER,
      annualPaymentsOptions: [
        {count: 14, label: {es: '14 pagas (2 extras)', en: '14 payments (2 extra)'}},
        {count: 12, label: {es: '12 pagas prorrateadas', en: '12 prorated payments'}},
      ],
    },
    defaults: {
      countryCode: 'ES',
      annualPaymentsCount: 14,
      includeThirteenthMonth: false,
      socialSecurityPct: 6.47,
      thirteenthSocialSecurityPct: 0,
      educationalInsurancePct: 0,
      useProgressivePanamaIsr: false,
      flatIncomeTaxPct: 15,
      extraDeductions: [],
    },
  },
  US: {
    code: 'US',
    region: 'en-US',
    countryLabel: {es: 'Estados Unidos', en: 'United States'},
    shortLabel: {es: 'EE.UU.', en: 'US'},
    defaultCurrency: 'USD',
    allowCustomCurrency: false,
    defaultPayCycle: 'biweekly',
    defaultAnnualPayments: 12,
    groceryBenchmarkPerPersonMonthly: 320,
    supportsProgressivePanamaIsr: false,
    labels: {
      primaryDeduction: {es: 'Seguro Social y Medicare (FICA)', en: 'Social Security & Medicare (FICA)'},
      secondaryDeduction: {es: 'Impuesto estatal (opcional)', en: 'State income tax (optional)'},
      incomeTax: {es: 'Impuesto federal (estimado)', en: 'Federal income tax (est.)'},
      extraPayName: {es: 'Bono anual opcional', en: 'Optional annual bonus'},
      extraPaySchedule: {
        es: 'Referencia de 12 meses; puedes incluir 1 mes equivalente si recibes bono anual',
        en: 'Standard 12-month pay; optionally add 1 month equivalent if you receive an annual bonus',
      },
      extraPayInstallments: 1,
      extraPayDeductionLabel: null,
      disclaimer: GENERIC_ESTIMATE_DISCLAIMER,
      annualPaymentsOptions: [
        {count: 12, label: {es: '12 pagas / sin bono fijo', en: '12 payments / standard'}},
        {count: 13, label: {es: '12 + bono anual opcional', en: '12 + optional annual bonus'}},
      ],
    },
    defaults: {
      countryCode: 'US',
      annualPaymentsCount: 12,
      includeThirteenthMonth: false,
      socialSecurityPct: 7.65,
      thirteenthSocialSecurityPct: 0,
      educationalInsurancePct: 4,
      useProgressivePanamaIsr: false,
      flatIncomeTaxPct: 12,
      extraDeductions: [],
    },
  },
  EU: {
    code: 'EU',
    region: 'en-EU',
    countryLabel: {es: 'Europa general', en: 'Europe (general)'},
    shortLabel: {es: 'Europa', en: 'Europe'},
    defaultCurrency: 'EUR',
    allowCustomCurrency: false,
    defaultPayCycle: 'monthly_12',
    defaultAnnualPayments: 12,
    groceryBenchmarkPerPersonMonthly: 260,
    supportsProgressivePanamaIsr: false,
    labels: {
      primaryDeduction: {es: 'Seguridad social', en: 'Social security'},
      secondaryDeduction: null,
      incomeTax: {es: 'Impuesto sobre la renta', en: 'Income tax (est.)'},
      extraPayName: {es: 'Paga extra anual', en: 'Optional extra annual pay'},
      extraPaySchedule: {
        es: 'Configurable a 12, 13 o 14 pagas según tu país y convenio',
        en: 'Configurable to 12, 13, or 14 payments depending on your country and contract',
      },
      extraPayInstallments: 1,
      extraPayDeductionLabel: null,
      disclaimer: GENERIC_ESTIMATE_DISCLAIMER,
      annualPaymentsOptions: [
        {count: 12, label: {es: '12 pagas', en: '12 payments'}},
        {count: 13, label: {es: '13 pagas', en: '13 payments'}},
        {count: 14, label: {es: '14 pagas', en: '14 payments'}},
      ],
    },
    defaults: {
      countryCode: 'EU',
      annualPaymentsCount: 12,
      includeThirteenthMonth: false,
      socialSecurityPct: 9,
      thirteenthSocialSecurityPct: 0,
      educationalInsurancePct: 0,
      useProgressivePanamaIsr: false,
      flatIncomeTaxPct: 15,
      extraDeductions: [],
    },
  },
  CUSTOM: {
    code: 'CUSTOM',
    region: 'en-US',
    countryLabel: {es: 'Otro país / Personalizado', en: 'Other country / Custom'},
    shortLabel: {es: 'Otro país', en: 'Other'},
    defaultCurrency: 'USD',
    allowCustomCurrency: true,
    defaultPayCycle: 'monthly_12',
    defaultAnnualPayments: 12,
    groceryBenchmarkPerPersonMonthly: 240,
    supportsProgressivePanamaIsr: false,
    labels: {
      primaryDeduction: {es: 'Seguridad social / aportes', en: 'Social security / contributions'},
      secondaryDeduction: {es: 'Otro aporte obligatorio', en: 'Other mandatory contribution'},
      incomeTax: {es: 'Impuesto sobre la renta', en: 'Income tax (est.)'},
      extraPayName: {es: 'Paga extra / bono anual', en: 'Extra pay / annual bonus'},
      extraPaySchedule: {
        es: 'Elige 12, 13 o 14 pagas al año y tu moneda local',
        en: 'Pick 12, 13, or 14 annual payments and your local currency',
      },
      extraPayInstallments: 1,
      extraPayDeductionLabel: null,
      disclaimer: GENERIC_ESTIMATE_DISCLAIMER,
      annualPaymentsOptions: [
        {count: 12, label: {es: '12 pagas', en: '12 payments'}},
        {count: 13, label: {es: '13 pagas', en: '13 payments'}},
        {count: 14, label: {es: '14 pagas', en: '14 payments'}},
      ],
    },
    defaults: {
      countryCode: 'CUSTOM',
      annualPaymentsCount: 12,
      includeThirteenthMonth: false,
      socialSecurityPct: 8,
      thirteenthSocialSecurityPct: 0,
      educationalInsurancePct: 0,
      useProgressivePanamaIsr: false,
      flatIncomeTaxPct: 10,
      extraDeductions: [],
    },
  },
};

export function isValidCountryPreset(value: unknown): value is CountryPresetCode {
  return typeof value === 'string' && COUNTRY_PRESET_ORDER.includes(value as CountryPresetCode);
}

export function isValidAnnualPayments(value: unknown): value is AnnualPaymentsCount {
  return value === 12 || value === 13 || value === 14;
}

export function isValidCurrencyCode(value: unknown): value is CurrencyCode {
  return typeof value === 'string' && SUPPORTED_CURRENCIES.some((c) => c.code === value);
}

export function resolveCountryFromRegion(
  region: RegionCode,
  currency?: CurrencyCode,
): CountryPresetCode {
  switch (region) {
    case 'es-PA':
      return 'PA';
    case 'es-419':
      if (currency === 'COP') return 'CO';
      if (currency === 'BRL') return 'BR';
      if (currency === 'ARS') return 'AR';
      if (currency === 'UYU') return 'UY';
      return 'MX';
    case 'es-ES':
      return 'ES';
    case 'en-EU':
      return 'EU';
    case 'en-US':
    default:
      if (currency && currency !== 'USD') return 'CUSTOM';
      return 'US';
  }
}

export function getCountryPayrollPreset(code: CountryPresetCode): CountryPayrollPreset {
  return COUNTRY_PAYROLL_PRESETS[code] ?? COUNTRY_PAYROLL_PRESETS.CUSTOM;
}

export function getProfileCountryCode(profile: Pick<UserProfile, 'countryCode' | 'region' | 'currency'>): CountryPresetCode {
  if (isValidCountryPreset(profile.countryCode)) {
    return profile.countryCode;
  }
  return resolveCountryFromRegion(profile.region, profile.currency);
}

export function getDefaultPayrollConfigForCountry(
  code: CountryPresetCode,
  annualPaymentsOverride?: AnnualPaymentsCount,
): PayrollConfig {
  const preset = getCountryPayrollPreset(code);
  const annualPaymentsCount = annualPaymentsOverride ?? preset.defaultAnnualPayments;
  return {
    ...preset.defaults,
    countryCode: preset.code,
    annualPaymentsCount,
    includeThirteenthMonth: annualPaymentsCount === 13,
    useProgressivePanamaIsr: preset.supportsProgressivePanamaIsr,
    extraDeductions: [],
  };
}

export function getEffectiveAnnualPayments(config: PayrollConfig): AnnualPaymentsCount {
  if (isValidAnnualPayments(config.annualPaymentsCount)) {
    return config.annualPaymentsCount;
  }
  return config.includeThirteenthMonth ? 13 : 12;
}

/**
 * Formats a concise, country-appropriate 1-line annual base estimate.
 * Never leaks Panama terminology ("13 partidas", "décimo tercer mes") into other presets.
 */
export function formatAnnualBaseNote(
  countryCode: CountryPresetCode,
  annualPayments: AnnualPaymentsCount,
  formattedAnnualBase: string,
  lang: LanguageCode,
): string {
  const preset = getCountryPayrollPreset(countryCode);
  if (countryCode === 'PA') {
    if (annualPayments === 13) {
      return lang === 'es'
        ? `Base anual estimada en 13 partidas (12 meses + décimo tercer mes): ${formattedAnnualBase}.`
        : `Estimated annual base over 13 payments (12 months + 13th-month bonus): ${formattedAnnualBase}.`;
    }
    return lang === 'es'
      ? `Base anual estimada en 12 pagos mensuales: ${formattedAnnualBase}.`
      : `Estimated annual base over 12 monthly payments: ${formattedAnnualBase}.`;
  }

  if (annualPayments === 12) {
    return lang === 'es'
      ? `Ingreso bruto anual estimado en 12 pagas: ${formattedAnnualBase}.`
      : `Estimated gross annual pay over 12 payments: ${formattedAnnualBase}.`;
  }

  const extraName = preset.labels.extraPayName[lang]
    .replace(/\s*\([^)]*(?:pagas|payments)[^)]*\)/i, '')
    .trim();
  return lang === 'es'
    ? `Ingreso bruto anual estimado en ${annualPayments} pagas (incluye ${extraName.toLowerCase()}): ${formattedAnnualBase}.`
    : `Estimated gross annual pay over ${annualPayments} payments (includes ${extraName.toLowerCase()}): ${formattedAnnualBase}.`;
}

/**
 * Returns the localized UI copy bundle for a country preset — shared by components and unit tests
 * to guarantee zero Panama-specific residue when another country is active.
 */
export function getCountryPayrollUiCopy(
  countryCode: CountryPresetCode,
  annualPayments: AnnualPaymentsCount,
  lang: LanguageCode,
  formattedAnnualBase = '0',
) {
  const preset = getCountryPayrollPreset(countryCode);
  return {
    countryLabel: preset.countryLabel[lang],
    currency: preset.defaultCurrency,
    annualPayments,
    primaryDeduction: preset.labels.primaryDeduction[lang],
    secondaryDeduction: preset.labels.secondaryDeduction
      ? preset.labels.secondaryDeduction[lang]
      : null,
    incomeTax: preset.labels.incomeTax[lang],
    extraPayName: preset.labels.extraPayName[lang],
    extraPaySchedule: preset.labels.extraPaySchedule[lang],
    extraPayDeductionLabel: preset.labels.extraPayDeductionLabel
      ? preset.labels.extraPayDeductionLabel[lang]
      : null,
    disclaimer: preset.labels.disclaimer[lang],
    annualBaseNote: formatAnnualBaseNote(countryCode, annualPayments, formattedAnnualBase, lang),
    annualPaymentsOptions: preset.labels.annualPaymentsOptions.map((opt) => ({
      count: opt.count,
      label: opt.label[lang],
    })),
    supportsProgressivePanamaIsr: preset.supportsProgressivePanamaIsr,
  };
}

/**
 * Updates a user profile when changing country while keeping `profile.language` completely untouched.
 * Never forcefully discards existing payroll configuration; returns `shouldPromptPayrollPreset: true`
 * so the UI can let the user opt in to the new country's template without erasing their custom numbers.
 */
export function applyCountrySelectionToProfile(
  profile: UserProfile,
  nextCountry: CountryPresetCode,
  options?: {
    applyPayrollPreset?: boolean;
    customCurrency?: CurrencyCode;
    customAnnualPayments?: AnnualPaymentsCount;
  },
): {profile: UserProfile; shouldPromptPayrollPreset: boolean} {
  const preset = getCountryPayrollPreset(nextCountry);
  const nextCurrency: CurrencyCode =
    preset.allowCustomCurrency && options?.customCurrency
      ? options.customCurrency
      : preset.allowCustomCurrency
        ? profile.currency
        : preset.defaultCurrency;

  const hasExistingPayroll = Boolean(profile.payroll);
  const currentPayrollCountry = profile.payroll?.countryCode ?? getProfileCountryCode(profile);
  const payrollDiffers = hasExistingPayroll && currentPayrollCountry !== nextCountry;

  let nextPayroll = profile.payroll;
  let nextPayCycle = profile.payCycle;
  let nextIncomePerCycle = profile.incomePerCycle;

  if (hasExistingPayroll && profile.payroll && options?.applyPayrollPreset) {
    const freshDefaults = getDefaultPayrollConfigForCountry(
      nextCountry,
      options.customAnnualPayments,
    );
    const mergedConfig: PayrollConfig = {
      ...freshDefaults,
      // Always preserve user's own extra deductions (health plan, loan, cooperative, etc.)
      extraDeductions: sanitizeExtraDeductions(profile.payroll.extraDeductions),
    };
    nextPayCycle = preset.allowCustomCurrency ? profile.payCycle : preset.defaultPayCycle;
    const referenceAmount =
      profile.payroll.inputMode === 'gross'
        ? profile.payroll.grossPerCycle
        : profile.payroll.netPerCycle;
    const built = buildPayrollSettings(
      referenceAmount,
      profile.payroll.inputMode,
      nextPayCycle,
      mergedConfig,
    );
    nextPayroll = built.settings;
    nextIncomePerCycle = built.settings.netPerCycle;
  } else if (!hasExistingPayroll) {
    nextPayCycle = preset.allowCustomCurrency ? profile.payCycle : preset.defaultPayCycle;
  }

  return {
    profile: {
      ...profile,
      // Language preference stays strictly decoupled from country selection
      language: profile.language,
      countryCode: nextCountry,
      region: preset.region,
      currency: nextCurrency,
      payCycle: nextPayCycle,
      incomePerCycle: nextIncomePerCycle,
      ...(nextPayroll ? {payroll: nextPayroll} : {}),
    },
    shouldPromptPayrollPreset: payrollDiffers && !options?.applyPayrollPreset,
  };
}

export interface ThirteenthMonthBreakdown {
  annualGross: number;
  annualSocialSecurity: number;
  annualEducationalInsurance: number; // Always 0 in Panama (legally exempt)
  annualIncomeTaxShare: number;
  annualNet: number;
  /** Each of the 3 statutory installments in Panama (April, August, December). */
  installmentGross: number;
  installmentSocialSecurity: number;
  installmentEducationalInsurance: number;
  installmentIncomeTaxShare: number;
  installmentNet: number;
}

export interface ExtraPaySummary {
  extraMonths: number;
  installments: 1 | 2 | 3;
  annualGross: number;
  annualEstimatedDeductions: number;
  annualEstimatedNet: number;
  installmentGross: number;
  installmentEstimatedNet: number;
}

export interface PayrollBreakdown {
  grossPerCycle: number;
  netPerCycle: number;
  grossMonthly: number;
  netMonthly: number;
  annualPaymentsCount: AnnualPaymentsCount;
  annualTaxableBase: number;
  annualIncomeTax: number;
  socialSecurityMonthly: number;
  educationalInsuranceMonthly: number;
  incomeTaxMonthly: number;
  extraFixedMonthly: number;
  extraPercentMonthly: number;
  extraDeductionsMonthly: number;
  extraBreakdown: {id: string; label: string; monthlyAmount: number; cycleAmount: number}[];
  socialSecurityPerCycle: number;
  educationalInsurancePerCycle: number;
  incomeTaxPerCycle: number;
  extraDeductionsPerCycle: number;
  rawTotalDeductionsMonthly: number;
  totalDeductionsMonthly: number;
  totalDeductionsPerCycle: number;
  deductionsCapped: boolean;
  overflowMonthly: number;
  effectiveDeductionPct: number;
  taxBracket: '0%' | '15%' | '25%' | 'flat';
  thirteenthMonth: ThirteenthMonthBreakdown;
  extraPay: ExtraPaySummary | null;
  isReachable: boolean;
}

export const PANAMA_ISR_TIER_1_LIMIT = 11000;
export const PANAMA_ISR_TIER_2_LIMIT = 50000;
export const PANAMA_ISR_TIER_2_RATE = 0.15;
export const PANAMA_ISR_TIER_3_RATE = 0.25;
const PANAMA_ISR_TIER_2_MAX_TAX =
  (PANAMA_ISR_TIER_2_LIMIT - PANAMA_ISR_TIER_1_LIMIT) * PANAMA_ISR_TIER_2_RATE; // 5,850

export function roundCents(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const rounded = Math.round((value + Number.EPSILON) * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function clampPct(value: number, max = 100): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(max, value));
}

function clampNonNegative(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, value);
}

/**
 * Number of pay cycles contained in one normalized calendar month.
 * Matches normalizeToMonthly() in financeService.ts.
 */
export function getPayCyclesPerMonth(payCycle: PayCycle): number {
  switch (payCycle) {
    case 'quincenal':
      return 2;
    case 'biweekly':
      return 26 / 12;
    case 'monthly_14':
      return 14 / 12;
    case 'monthly_12':
    default:
      return 1;
  }
}

export function cycleToMonthly(amountPerCycle: number, payCycle: PayCycle): number {
  return clampNonNegative(amountPerCycle) * getPayCyclesPerMonth(payCycle);
}

export function monthlyToCycle(amountMonthly: number, payCycle: PayCycle): number {
  return clampNonNegative(amountMonthly) / getPayCyclesPerMonth(payCycle);
}

export function getDefaultPayrollConfig(region: RegionCode): PayrollConfig {
  return getDefaultPayrollConfigForCountry(resolveCountryFromRegion(region));
}

export function sanitizeExtraDeductions(list: PayrollExtraDeduction[]): PayrollExtraDeduction[] {
  if (!Array.isArray(list)) return [];
  return list.map((item, idx) => ({
    id: typeof item.id === 'string' && item.id.trim() ? item.id : `ded_${idx + 1}`,
    label: typeof item.label === 'string' ? item.label : '',
    type: item.type === 'percent' ? 'percent' : 'fixed',
    value: item.type === 'percent' ? clampPct(item.value, 100) : clampNonNegative(item.value),
  }));
}

export function sanitizePayrollConfig(
  config: Partial<PayrollConfig>,
  region: RegionCode,
  countryCodeOverride?: CountryPresetCode,
): PayrollConfig {
  const resolvedCountry: CountryPresetCode = isValidCountryPreset(countryCodeOverride)
    ? countryCodeOverride
    : isValidCountryPreset(config.countryCode)
      ? config.countryCode
      : resolveCountryFromRegion(region);
  const preset = getCountryPayrollPreset(resolvedCountry);
  const defaults = preset.defaults;

  const annualPaymentsCount: AnnualPaymentsCount = isValidAnnualPayments(config.annualPaymentsCount)
    ? config.annualPaymentsCount
    : typeof config.includeThirteenthMonth === 'boolean'
      ? config.includeThirteenthMonth
        ? 13
        : 12
      : preset.defaultAnnualPayments;

  const allowPanamaProgressive = preset.supportsProgressivePanamaIsr;

  return {
    countryCode: resolvedCountry,
    annualPaymentsCount,
    includeThirteenthMonth: annualPaymentsCount === 13,
    socialSecurityPct:
      typeof config.socialSecurityPct === 'number'
        ? clampPct(config.socialSecurityPct, 100)
        : defaults.socialSecurityPct,
    thirteenthSocialSecurityPct: allowPanamaProgressive
      ? typeof config.thirteenthSocialSecurityPct === 'number'
        ? clampPct(config.thirteenthSocialSecurityPct, 100)
        : defaults.thirteenthSocialSecurityPct
      : 0,
    educationalInsurancePct:
      typeof config.educationalInsurancePct === 'number'
        ? clampPct(config.educationalInsurancePct, 100)
        : defaults.educationalInsurancePct,
    useProgressivePanamaIsr: allowPanamaProgressive
      ? typeof config.useProgressivePanamaIsr === 'boolean'
        ? config.useProgressivePanamaIsr
        : defaults.useProgressivePanamaIsr
      : false,
    flatIncomeTaxPct:
      typeof config.flatIncomeTaxPct === 'number'
        ? clampPct(config.flatIncomeTaxPct, 100)
        : defaults.flatIncomeTaxPct,
    extraDeductions: sanitizeExtraDeductions(config.extraDeductions ?? defaults.extraDeductions),
  };
}

/**
 * Progressive salaried income tax (ISR) for Panama (Art. 700 Fiscal Code).
 * Referential for salaried workers: 0% up to 11,000; 15% up to 50,000; 25% above 50,000.
 * Social Security (CSS) and Educational Insurance are not deducted from salaried ISR base.
 */
export function computePanamaAnnualIsr(annualTaxableIncome: number): {
  annualTax: number;
  bracket: '0%' | '15%' | '25%';
} {
  const safeAnnual = clampNonNegative(annualTaxableIncome);
  if (safeAnnual <= PANAMA_ISR_TIER_1_LIMIT) {
    return {annualTax: 0, bracket: '0%'};
  }
  if (safeAnnual <= PANAMA_ISR_TIER_2_LIMIT) {
    return {
      annualTax: (safeAnnual - PANAMA_ISR_TIER_1_LIMIT) * PANAMA_ISR_TIER_2_RATE,
      bracket: '15%',
    };
  }
  return {
    annualTax:
      PANAMA_ISR_TIER_2_MAX_TAX + (safeAnnual - PANAMA_ISR_TIER_2_LIMIT) * PANAMA_ISR_TIER_3_RATE,
    bracket: '25%',
  };
}

function usesProgressivePanama(config: PayrollConfig): boolean {
  if (!config.useProgressivePanamaIsr) return false;
  if (config.countryCode && config.countryCode !== 'PA') return false;
  return true;
}

function computeMonthlyComponentsExact(
  grossMonthly: number,
  payCycle: PayCycle,
  config: PayrollConfig,
) {
  const gross = clampNonNegative(grossMonthly);
  const annualPaymentsCount = getEffectiveAnnualPayments(config);
  const socialSecurityRate = clampPct(config.socialSecurityPct, 100) / 100;
  const educationalRate = clampPct(config.educationalInsurancePct, 100) / 100;
  const flatTaxRate = clampPct(config.flatIncomeTaxPct, 100) / 100;

  const socialSecurity = gross * socialSecurityRate;
  const educationalInsurance = gross * educationalRate;

  const singleMonthGross =
    payCycle === 'monthly_14'
      ? roundCents(gross / getPayCyclesPerMonth(payCycle))
      : gross;
  const annualTaxableBase = singleMonthGross * annualPaymentsCount;
  const monthlyPaymentAdjustment = payCycle === 'monthly_14' ? 14 / 12 : 1;
  let annualIncomeTax = 0;
  let incomeTax = 0;
  let taxBracket: '0%' | '15%' | '25%' | 'flat' = 'flat';

  if (usesProgressivePanama(config)) {
    const isr = computePanamaAnnualIsr(annualTaxableBase);
    annualIncomeTax = isr.annualTax;
    incomeTax = (annualIncomeTax / annualPaymentsCount) * monthlyPaymentAdjustment;
    taxBracket = isr.bracket;
  } else {
    annualIncomeTax = annualTaxableBase * flatTaxRate;
    incomeTax = (annualIncomeTax / annualPaymentsCount) * monthlyPaymentAdjustment;
    taxBracket = 'flat';
  }

  let extraFixed = 0;
  let extraPercent = 0;
  const extrasExact = sanitizeExtraDeductions(config.extraDeductions).map((d) => {
    const monthly = d.type === 'percent' ? gross * (d.value / 100) : d.value;
    if (d.type === 'percent') extraPercent += monthly;
    else extraFixed += monthly;
    return {id: d.id, label: d.label, monthly};
  });

  const rawTotalDeductions =
    socialSecurity + educationalInsurance + incomeTax + extraFixed + extraPercent;
  const net = Math.max(0, gross - rawTotalDeductions);

  return {
    gross,
    annualPaymentsCount,
    annualTaxableBase,
    annualIncomeTax,
    taxBracket,
    socialSecurity,
    educationalInsurance,
    incomeTax,
    extraFixed,
    extraPercent,
    extrasExact,
    rawTotalDeductions,
    net,
  };
}

export function computeThirteenthMonthBreakdown(
  grossMonthly: number,
  config: PayrollConfig,
): ThirteenthMonthBreakdown {
  const gross = clampNonNegative(grossMonthly);
  const cssRate13 = clampPct(config.thirteenthSocialSecurityPct, 100) / 100;
  const annualCss = roundCents(gross * cssRate13);
  // Panama salaried rule: Educational Insurance (Seguro Educativo) is legally exempt on 13th month
  const annualSe = 0;
  const annualPayments = getEffectiveAnnualPayments(config);
  const annualIsrShare =
    usesProgressivePanama(config) && annualPayments === 13
      ? roundCents(computePanamaAnnualIsr(gross * 13).annualTax / 13)
      : 0;
  const annualNet = roundCents(Math.max(0, gross - annualCss - annualSe - annualIsrShare));

  return {
    annualGross: roundCents(gross),
    annualSocialSecurity: annualCss,
    annualEducationalInsurance: annualSe,
    annualIncomeTaxShare: annualIsrShare,
    annualNet,
    installmentGross: roundCents(gross / 3),
    installmentSocialSecurity: roundCents(annualCss / 3),
    installmentEducationalInsurance: 0,
    installmentIncomeTaxShare: roundCents(annualIsrShare / 3),
    installmentNet: roundCents(annualNet / 3),
  };
}

export function computeExtraPaySummary(
  grossMonthly: number,
  payCycle: PayCycle,
  config: PayrollConfig,
): ExtraPaySummary | null {
  const annualPayments = getEffectiveAnnualPayments(config);
  if (annualPayments <= 12) return null;

  const extraMonths = annualPayments - 12;
  const countryCode = config.countryCode ?? (config.useProgressivePanamaIsr ? 'PA' : 'CUSTOM');
  const preset = getCountryPayrollPreset(countryCode);
  const installments = preset.labels.extraPayInstallments;

  // For monthly_14, grossMonthly is already normalized by 14/12, so recover the single monthly base paycheck
  const singleMonthBase =
    payCycle === 'monthly_14' ? clampNonNegative(grossMonthly) * (12 / 14) : clampNonNegative(grossMonthly);
  const annualGross = roundCents(singleMonthBase * extraMonths);

  if (countryCode === 'PA') {
    const tm = computeThirteenthMonthBreakdown(singleMonthBase, config);
    return {
      extraMonths: 1,
      installments: 3,
      annualGross: tm.annualGross,
      annualEstimatedDeductions: roundCents(tm.annualSocialSecurity + tm.annualIncomeTaxShare),
      annualEstimatedNet: tm.annualNet,
      installmentGross: tm.installmentGross,
      installmentEstimatedNet: tm.installmentNet,
    };
  }

  const estRate =
    Math.min(
      100,
      clampPct(config.socialSecurityPct, 100) +
        clampPct(config.educationalInsurancePct, 100) +
        clampPct(config.flatIncomeTaxPct, 100),
    ) / 100;
  const annualEstimatedDeductions = roundCents(annualGross * estRate);
  const annualEstimatedNet = roundCents(Math.max(0, annualGross - annualEstimatedDeductions));

  return {
    extraMonths,
    installments,
    annualGross,
    annualEstimatedDeductions,
    annualEstimatedNet,
    installmentGross: roundCents(annualGross / installments),
    installmentEstimatedNet: roundCents(annualEstimatedNet / installments),
  };
}

export function computePayrollFromGrossMonthly(
  grossMonthly: number,
  payCycle: PayCycle,
  config: PayrollConfig,
  isReachable = true,
): PayrollBreakdown {
  const exact = computeMonthlyComponentsExact(grossMonthly, payCycle, config);
  const cyclesPerMonth = getPayCyclesPerMonth(payCycle);

  const grossM = roundCents(exact.gross);
  const ssM = roundCents(exact.socialSecurity);
  const seM = roundCents(exact.educationalInsurance);
  const taxM = roundCents(exact.incomeTax);
  const extraFixedM = roundCents(exact.extraFixed);
  const extraPercentM = roundCents(exact.extraPercent);
  const extraM = roundCents(extraFixedM + extraPercentM);

  const rawTotalM = roundCents(exact.rawTotalDeductions);
  const deductionsCapped = rawTotalM > grossM;
  const overflowMonthly = deductionsCapped ? roundCents(rawTotalM - grossM) : 0;
  const totalDeductionsMonthly = deductionsCapped ? grossM : rawTotalM;
  const netMonthly = roundCents(Math.max(0, grossM - totalDeductionsMonthly));

  const effectiveDeductionPct =
    grossM > 0 ? roundCents((totalDeductionsMonthly / grossM) * 100) : 0;

  return {
    grossPerCycle: roundCents(grossM / cyclesPerMonth),
    netPerCycle: roundCents(netMonthly / cyclesPerMonth),
    grossMonthly: grossM,
    netMonthly,
    annualPaymentsCount: exact.annualPaymentsCount,
    annualTaxableBase: roundCents(exact.annualTaxableBase),
    annualIncomeTax: roundCents(exact.annualIncomeTax),
    socialSecurityMonthly: ssM,
    educationalInsuranceMonthly: seM,
    incomeTaxMonthly: taxM,
    extraFixedMonthly: extraFixedM,
    extraPercentMonthly: extraPercentM,
    extraDeductionsMonthly: extraM,
    extraBreakdown: exact.extrasExact.map((item) => {
      const m = roundCents(item.monthly);
      return {
        id: item.id,
        label: item.label,
        monthlyAmount: m,
        cycleAmount: roundCents(m / cyclesPerMonth),
      };
    }),
    socialSecurityPerCycle: roundCents(ssM / cyclesPerMonth),
    educationalInsurancePerCycle: roundCents(seM / cyclesPerMonth),
    incomeTaxPerCycle: roundCents(taxM / cyclesPerMonth),
    extraDeductionsPerCycle: roundCents(extraM / cyclesPerMonth),
    rawTotalDeductionsMonthly: rawTotalM,
    totalDeductionsMonthly,
    totalDeductionsPerCycle: roundCents(totalDeductionsMonthly / cyclesPerMonth),
    deductionsCapped,
    overflowMonthly,
    effectiveDeductionPct,
    taxBracket: exact.taxBracket,
    thirteenthMonth: computeThirteenthMonthBreakdown(grossM, config),
    extraPay: computeExtraPaySummary(grossM, payCycle, config),
    isReachable,
  };
}

/**
 * Inverse calculation (Net -> Gross) using monotonic binary search rounded to cents.
 * Handles progressive Panama ISR brackets plus arbitrary fixed and percentage deductions.
 */
export function solveGrossMonthlyFromNetMonthly(
  targetNetMonthly: number,
  payCycle: PayCycle,
  config: PayrollConfig,
): PayrollBreakdown {
  const target = clampNonNegative(targetNetMonthly);
  if (target === 0) {
    return computePayrollFromGrossMonthly(0, payCycle, config, true);
  }

  const extraPctSum = sanitizeExtraDeductions(config.extraDeductions)
    .filter((d) => d.type === 'percent')
    .reduce((sum, d) => sum + d.value, 0);
  const topTaxPct = usesProgressivePanama(config) ? 25 : clampPct(config.flatIncomeTaxPct, 100);
  const topTotalPct =
    clampPct(config.socialSecurityPct, 100) +
    clampPct(config.educationalInsurancePct, 100) +
    topTaxPct +
    extraPctSum;

  let low = 0;
  let high = Math.max(100, target * 2);
  let expansions = 0;
  const maxGrossBound = 1e9;

  while (computeMonthlyComponentsExact(high, payCycle, config).net < target && high < maxGrossBound) {
    high *= 2;
    expansions += 1;
    if (expansions > 40) break;
  }

  if (computeMonthlyComponentsExact(high, payCycle, config).net < target && topTotalPct >= 100) {
    return computePayrollFromGrossMonthly(0, payCycle, config, false);
  }

  for (let i = 0; i < 80; i += 1) {
    const mid = (low + high) / 2;
    const netMid = computeMonthlyComponentsExact(mid, payCycle, config).net;
    if (netMid < target) {
      low = mid;
    } else {
      high = mid;
    }
  }

  const baseCandidate = roundCents(high);
  const candidates = [
    Math.max(0, roundCents(baseCandidate - 0.02)),
    Math.max(0, roundCents(baseCandidate - 0.01)),
    baseCandidate,
    roundCents(baseCandidate + 0.01),
    roundCents(baseCandidate + 0.02),
  ];

  let bestGross = baseCandidate;
  let bestError = Number.POSITIVE_INFINITY;
  for (const candidate of candidates) {
    const exactNet = computeMonthlyComponentsExact(candidate, payCycle, config).net;
    const err = Math.abs(exactNet - target);
    if (err < bestError) {
      bestError = err;
      bestGross = candidate;
    }
  }

  return computePayrollFromGrossMonthly(bestGross, payCycle, config, true);
}

export function computePayrollBreakdown(
  amountPerCycle: number,
  inputMode: PayrollInputMode,
  payCycle: PayCycle,
  config: PayrollConfig,
): PayrollBreakdown {
  const monthlyInput = cycleToMonthly(amountPerCycle, payCycle);
  if (inputMode === 'net') {
    return solveGrossMonthlyFromNetMonthly(monthlyInput, payCycle, config);
  }
  return computePayrollFromGrossMonthly(monthlyInput, payCycle, config, true);
}

export function buildPayrollSettings(
  amountPerCycle: number,
  inputMode: PayrollInputMode,
  payCycle: PayCycle,
  config: PayrollConfig,
): {settings: PayrollSettings; breakdown: PayrollBreakdown} {
  const annualPaymentsCount = getEffectiveAnnualPayments(config);
  const normalizedConfig: PayrollConfig = {
    ...config,
    annualPaymentsCount,
    includeThirteenthMonth: annualPaymentsCount === 13,
    useProgressivePanamaIsr: usesProgressivePanama(config),
    extraDeductions: sanitizeExtraDeductions(config.extraDeductions),
  };
  const breakdown = computePayrollBreakdown(amountPerCycle, inputMode, payCycle, normalizedConfig);
  const safeInput = roundCents(clampNonNegative(amountPerCycle));
  return {
    settings: {
      ...normalizedConfig,
      inputMode,
      grossPerCycle: inputMode === 'gross' ? safeInput : breakdown.grossPerCycle,
      netPerCycle: inputMode === 'net' ? safeInput : breakdown.netPerCycle,
    },
    breakdown,
  };
}
