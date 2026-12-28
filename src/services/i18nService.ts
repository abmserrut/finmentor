import type {
  CurrencyCode,
  DebtAccount,
  GlossaryEntry,
  LanguageCode,
  LocalizedText,
  PayCycle,
  ProfileMode,
  RegionCode,
  SubscriptionItem,
  Transaction,
  TransactionCategory,
  UserProfile,
} from '../types/finance';

export interface RegionalAlternative {
  name: LocalizedText;
  category: 'checking_zero' | 'high_yield' | 'sovereign_bonds' | 'index_etf' | 'btc_satellite';
  typicalYield: LocalizedText;
  feeNote: LocalizedText;
  educationalNote: LocalizedText;
}

export interface RegionConfig {
  code: RegionCode;
  defaultLanguage: LanguageCode;
  countryLabel: LocalizedText;
  shortLabel: LocalizedText;
  currency: CurrencyCode;
  defaultPayCycle: PayCycle;
  groceryBenchmarkPerPersonMonthly: number;
  regulatorName: LocalizedText;
  regulatorVerifyHint: LocalizedText;
  alternatives: RegionalAlternative[];
}

export const REGION_CONFIGS: Record<RegionCode, RegionConfig> = {
  'es-PA': {
    code: 'es-PA',
    defaultLanguage: 'es',
    countryLabel: {es: 'Panamá', en: 'Panama'},
    shortLabel: {es: 'Panamá', en: 'Panama'},
    currency: 'USD',
    defaultPayCycle: 'quincenal',
    groceryBenchmarkPerPersonMonthly: 185,
    regulatorName: {
      es: 'Superintendencia del Mercado de Valores (SMV) y SBP',
      en: 'Panama Securities Regulator (SMV) & SBP',
    },
    regulatorVerifyHint: {
      es: 'Verifica casas de valores y fondos autorizados en supervalores.gob.pa antes de depositar tu dinero.',
      en: 'Verify licensed brokers and funds on supervalores.gob.pa before sending any money.',
    },
    alternatives: [
      {
        name: {es: 'Cuenta corriente bancaria común (0% a 0.5%)', en: 'Standard checking account (0% to 0.5%)'},
        category: 'checking_zero',
        typicalYield: {es: '0.1% al año', en: '0.1% per year'},
        feeNote: {
          es: 'El dinero suele perder poder de compra frente a los precios',
          en: 'Cash slowly loses purchasing power to inflation',
        },
        educationalNote: {
          es: 'Útil solo para tus gastos de la quincena y del mes en curso.',
          en: 'Best kept strictly for this month’s everyday bills.',
        },
      },
      {
        name: {
          es: 'Cuenta de ahorro de mejor rendimiento o cooperativa regulada',
          en: 'High-yield savings or regulated credit union',
        },
        category: 'high_yield',
        typicalYield: {es: '3.5% a 4.75% al año', en: '3.5% to 4.75% per year'},
        feeNote: {es: 'Sin comisiones de compra o venta', en: 'No brokerage trading fees'},
        educationalNote: {
          es: 'Ideal para tu fondo de emergencia (3 a 6 meses) disponible cuando lo necesites.',
          en: 'Ideal for your 3 to 6 month emergency buffer with easy access.',
        },
      },
      {
        name: {
          es: 'Bonos del Tesoro de EE.UU. / Valores regulados en Panamá',
          en: 'US Treasury bonds / SMV-regulated bonds',
        },
        category: 'sovereign_bonds',
        typicalYield: {es: '4.0% a 4.8% al año', en: '4.0% to 4.8% per year'},
        feeNote: {
          es: 'A través de plataforma directa o puesto de bolsa regulado',
          en: 'Direct purchase or through a regulated brokerage house',
        },
        educationalNote: {
          es: 'Enfocado en cuidar tu dinero con respaldo estatal.',
          en: 'Focused on capital safety backed by government debt.',
        },
      },
      {
        name: {
          es: 'Fondo indexado amplio (como S&P 500)',
          en: 'Broad low-cost index fund (such as S&P 500)',
        },
        category: 'index_etf',
        typicalYield: {es: '7% a 9% histórico a largo plazo', en: '7% to 9% historical long-term avg'},
        feeNote: {
          es: '0.03% a 0.07% de comisión anual vs. 1.8% a 2.5% en fondos bancarios locales',
          en: '0.03% to 0.07% annual fee vs. 1.8% to 2.5% in local retail bank funds',
        },
        educationalNote: {
          es: 'Solo para dinero que no necesitarás en 5 años o más, después de pagar deudas caras.',
          en: 'Only for money you will not need for 5+ years, after paying off expensive debt.',
        },
      },
      {
        name: {
          es: 'Porción opcional en Bitcoin (máximo 1% a 5%)',
          en: 'Optional Bitcoin slice (1% to 5% max cap)',
        },
        category: 'btc_satellite',
        typicalYield: {es: 'Sube y baja muy fuerte (±50% al año)', en: 'Extreme swings (±50% per year)'},
        feeNote: {
          es: 'Requiere custodia cuidadosa; nunca con dinero de comida o alquiler',
          en: 'Requires careful custody; never use grocery or rent money',
        },
        educationalNote: {
          es: 'Solo opcional en el paso 4; simula una caída del 50% antes de decidir.',
          en: 'Optional Step 4 only; simulate a 50% drop before considering it.',
        },
      },
    ],
  },
  'es-419': {
    code: 'es-419',
    defaultLanguage: 'es',
    countryLabel: {es: 'Latinoamérica', en: 'Latin America'},
    shortLabel: {es: 'LATAM', en: 'LATAM'},
    currency: 'MXN',
    defaultPayCycle: 'quincenal',
    groceryBenchmarkPerPersonMonthly: 2900,
    regulatorName: {
      es: 'Regulador financiero oficial (CNBV / SFC / CMF)',
      en: 'Official local regulator (CNBV / SFC / CMF)',
    },
    regulatorVerifyHint: {
      es: 'Confirma que cualquier institución o plataforma esté registrada en el padrón oficial de tu país.',
      en: 'Confirm any institution or app is officially registered with your country’s regulator.',
    },
    alternatives: [
      {
        name: {es: 'Cuenta bancaria tradicional (0%)', en: 'Traditional bank checking (0%)'},
        category: 'checking_zero',
        typicalYield: {es: '0% al año', en: '0% per year'},
        feeNote: {es: 'Pierde valor cada mes frente a la inflación', en: 'Loses purchasing power monthly to inflation'},
        educationalNote: {es: 'Mantén aquí solo tus gastos de la quincena.', en: 'Keep only your paycheck spending here.'},
      },
      {
        name: {es: 'Cuenta remunerada / Caja regulada / Fiducuenta', en: 'High-yield regulated savings account'},
        category: 'high_yield',
        typicalYield: {es: '8% a 11% anual estimado', en: '8% to 11% nominal per year'},
        feeNote: {
          es: 'Revisa el tope del seguro de depósito (PROSOFIPO / FOGAFIN)',
          en: 'Check your local deposit insurance cap before depositing',
        },
        educationalNote: {
          es: 'Excelente lugar para tu fondo de emergencia sin sobresaltos.',
          en: 'Strong home for your emergency buffer without market swings.',
        },
      },
      {
        name: {es: 'Bonos del Gobierno (CETES / TES / Tesouro)', en: 'Government bonds (CETES / TES / Tesouro)'},
        category: 'sovereign_bonds',
        typicalYield: {es: '9% a 10.5% anual estimado', en: '9% to 10.5% nominal per year'},
        feeNote: {
          es: 'Sin comisión comprando directo en el portal oficial',
          en: 'Zero commission when bought directly on the public portal',
        },
        educationalNote: {
          es: 'Referencia de bajo riesgo para metas de 3 a 24 meses.',
          en: 'Low-risk reference option for 3 to 24 month goals.',
        },
      },
      {
        name: {es: 'Fondo indexado global o S&P 500', en: 'Global or S&P 500 index fund'},
        category: 'index_etf',
        typicalYield: {es: '8% a 10% histórico largo plazo en USD', en: '8% to 10% long-term avg in USD'},
        feeNote: {
          es: '0.05% de comisión anual vs. 2.2% en fondos bancarios comunes',
          en: '0.05% annual fee vs. 2.2% in typical retail bank funds',
        },
        educationalNote: {
          es: 'Ayuda a diversificar tus ahorros a largo plazo.',
          en: 'Helps diversify long-term savings globally.',
        },
      },
      {
        name: {es: 'Porción opcional en Bitcoin (máximo 1% a 5%)', en: 'Optional Bitcoin slice (1% to 5% max cap)'},
        category: 'btc_satellite',
        typicalYield: {es: 'Muy alta variación (±55% al año)', en: 'Very high volatility (±55% per year)'},
        feeNote: {
          es: 'Solo dinero extra después de completar tu fondo de emergencia',
          en: 'Only surplus money after completing your emergency fund',
        },
        educationalNote: {
          es: 'Evalúa escenarios de caída antes de arriesgar.',
          en: 'Stress-test sharp drops before risking cash.',
        },
      },
    ],
  },
  'en-US': {
    code: 'en-US',
    defaultLanguage: 'en',
    countryLabel: {es: 'Estados Unidos', en: 'United States'},
    shortLabel: {es: 'EE.UU.', en: 'US'},
    currency: 'USD',
    defaultPayCycle: 'biweekly',
    groceryBenchmarkPerPersonMonthly: 320,
    regulatorName: {
      es: 'SEC, FINRA y seguro de depósitos FDIC / NCUA',
      en: 'SEC, FINRA & FDIC / NCUA insurance',
    },
    regulatorVerifyHint: {
      es: 'Verifica asesores en FINRA BrokerCheck y confirma que tu cuenta tenga seguro FDIC o NCUA.',
      en: 'Verify advisors on FINRA BrokerCheck and confirm FDIC or NCUA deposit insurance.',
    },
    alternatives: [
      {
        name: {es: 'Cuenta corriente bancaria común (0.01%)', en: 'Big-bank checking / 0.01% savings'},
        category: 'checking_zero',
        typicalYield: {es: '0.01% al año', en: '0.01% per year'},
        feeNote: {es: 'A veces cobra cargos mensuales de mantenimiento', en: 'Often paired with monthly maintenance fees'},
        educationalNote: {es: 'Deja solo 2 a 4 semanas de gastos fijos aquí.', en: 'Keep only 2 to 4 weeks of bill coverage here.'},
      },
      {
        name: {es: 'Cuenta de alto rendimiento o cooperativa federal', en: 'High-yield savings / federal credit union'},
        category: 'high_yield',
        typicalYield: {es: '4.0% a 4.6% al año', en: '4.0% to 4.6% per year'},
        feeNote: {es: 'Asegurada por FDIC / NCUA hasta $250,000', en: 'FDIC / NCUA insured up to $250,000'},
        educationalNote: {es: 'El mejor lugar para tu respaldo de 3 a 6 meses.', en: 'Best home for your 3 to 6 month emergency buffer.'},
      },
      {
        name: {es: 'Letras del Tesoro de EE.UU. (TreasuryDirect)', en: 'US Treasury Bills (TreasuryDirect)'},
        category: 'sovereign_bonds',
        typicalYield: {es: '4.2% a 4.7% al año', en: '4.2% to 4.7% per year'},
        feeNote: {es: 'Sin recargo de intermediarios y ventaja fiscal estatal', en: 'Zero broker markup and state tax-exempt interest'},
        educationalNote: {es: 'Resguardo muy seguro para impuestos o metas cercanas.', en: 'Very safe parking for taxes or near-term goals.'},
      },
      {
        name: {es: 'Fondo indexado amplio de bajo costo (S&P 500)', en: 'Low-cost broad index fund (S&P 500)'},
        category: 'index_etf',
        typicalYield: {es: '7% a 9% histórico a largo plazo', en: '7% to 9% long-term avg'},
        feeNote: {es: '0.03% de comisión anual vs. 1.5%+ en fondos bancarios', en: '0.03% annual fee vs. 1.5%+ managed bank funds'},
        educationalNote: {es: 'Para construir patrimonio a largo plazo sin deudas caras.', en: 'Long-horizon wealth engine once expensive debt is cleared.'},
      },
      {
        name: {es: 'Porción opcional en Bitcoin (máximo 1% a 5%)', en: 'Optional Bitcoin slice (1% to 5% max cap)'},
        category: 'btc_satellite',
        typicalYield: {es: 'Riesgo alto de caída (±50% al año)', en: 'High drawdown risk (±50% per year)'},
        feeNote: {es: 'Nunca con fondo de emergencia ni dinero prestado', en: 'Never fund from emergency savings or credit'},
        educationalNote: {es: 'Solo simulación educativa en el paso 4.', en: 'Optional Step 4 educational volatility check.'},
      },
    ],
  },
  'es-ES': {
    code: 'es-ES',
    defaultLanguage: 'es',
    countryLabel: {es: 'España', en: 'Spain'},
    shortLabel: {es: 'España', en: 'Spain'},
    currency: 'EUR',
    defaultPayCycle: 'monthly_14',
    groceryBenchmarkPerPersonMonthly: 210,
    regulatorName: {
      es: 'CNMV y Banco de España',
      en: 'CNMV & Bank of Spain',
    },
    regulatorVerifyHint: {
      es: 'Comprueba entidades autorizadas y alertas de estafa en cnmv.es antes de invertir.',
      en: 'Verify authorized firms and scam alerts on cnmv.es before investing.',
    },
    alternatives: [
      {
        name: {es: 'Cuenta corriente tradicional (0%)', en: 'Traditional checking account (0%)'},
        category: 'checking_zero',
        typicalYield: {es: '0% al año', en: '0% per year'},
        feeNote: {es: 'Puede cobrar mantenimiento si no domicilias nómina', en: 'May charge fees without direct deposit'},
        educationalNote: {es: 'Solo para pagos corrientes del mes.', en: 'Strictly for routine monthly bills.'},
      },
      {
        name: {es: 'Cuenta remunerada o fondo monetario', en: 'Interest-bearing savings or money market fund'},
        category: 'high_yield',
        typicalYield: {es: '2.5% a 3.3% al año', en: '2.5% to 3.3% per year'},
        feeNote: {es: 'Fondo de Garantía de Depósitos hasta 100.000 €', en: 'Deposit guarantee scheme up to €100,000'},
        educationalNote: {es: 'Base sólida para tu colchón de 3 a 6 meses.', en: 'Solid base for a 3 to 6 month safety cushion.'},
      },
      {
        name: {es: 'Letras del Tesoro Público', en: 'Spanish Treasury Bills (Letras del Tesoro)'},
        category: 'sovereign_bonds',
        typicalYield: {es: '2.7% a 3.4% al año', en: '2.7% to 3.4% per year'},
        feeNote: {es: 'Compra directa en tesoro.es con comisión mínima', en: 'Direct purchase at tesoro.es with minimal cost'},
        educationalNote: {es: 'Alternativa conservadora sin comisiones bancarias altas.', en: 'Conservative option without heavy bank fees.'},
      },
      {
        name: {es: 'Fondo indexado global o S&P 500', en: 'Global or S&P 500 index fund'},
        category: 'index_etf',
        typicalYield: {es: '7% a 8.5% histórico a largo plazo', en: '7% to 8.5% historical avg'},
        feeNote: {es: '0.12% de comisión anual vs. 1.75% en fondos bancarios', en: '0.12% annual fee vs. 1.75% retail bank funds'},
        educationalNote: {es: 'Pensado para 10 años o más con ventajas en traspasos.', en: 'Long-term 10+ year horizon with transfer efficiency.'},
      },
      {
        name: {es: 'Porción opcional en Bitcoin (máximo 1% a 5%)', en: 'Optional Bitcoin slice (1% to 5% max cap)'},
        category: 'btc_satellite',
        typicalYield: {es: 'Sube y baja muy fuerte (±50% al año)', en: 'Extreme swings (±50% per year)'},
        feeNote: {es: 'Con obligación fiscal y riesgo elevado', en: 'Tax reportable and high volatility risk'},
        educationalNote: {es: 'Solo dinero prescindible tras cubrir colchón y deudas.', en: 'Only discretionary cash after safety cushion and debt.'},
      },
    ],
  },
  'en-EU': {
    code: 'en-EU',
    defaultLanguage: 'en',
    countryLabel: {es: 'Europa (Zona Euro)', en: 'Europe (Eurozone)'},
    shortLabel: {es: 'Europa', en: 'Europe'},
    currency: 'EUR',
    defaultPayCycle: 'monthly_12',
    groceryBenchmarkPerPersonMonthly: 230,
    regulatorName: {
      es: 'ESMA y autoridad nacional de tu país',
      en: 'ESMA & your national regulator',
    },
    regulatorVerifyHint: {
      es: 'Verifica fondos y plataformas con la autoridad de tu país (BaFin, AMF, CNMV, AFM).',
      en: 'Verify funds and brokers with your national authority (BaFin, AMF, CNMV, AFM).',
    },
    alternatives: [
      {
        name: {es: 'Cuenta bancaria común (0%)', en: '0% retail bank account'},
        category: 'checking_zero',
        typicalYield: {es: '0% al año', en: '0% per year'},
        feeNote: {es: 'Pierde poder adquisitivo por la inflación anual', en: 'Eroded quietly by annual inflation'},
        educationalNote: {es: 'Solo para facturas del mes y transporte diario.', en: 'Keep strictly for monthly bills and daily transit.'},
      },
      {
        name: {es: 'Ahorro garantizado UE o fondo monetario', en: 'EU guaranteed savings or money market fund'},
        category: 'high_yield',
        typicalYield: {es: '2.6% a 3.4% al año', en: '2.6% to 3.4% per year'},
        feeNote: {es: 'Cobertura europea de depósitos hasta 100.000 €', en: '€100,000 EU Deposit Guarantee Scheme'},
        educationalNote: {es: 'Ideal para tu colchón de 3 a 6 meses.', en: 'Best home for your 3 to 6 month safety cushion.'},
      },
      {
        name: {es: 'Bonos y letras soberanas europeas', en: 'EU government bills & bonds'},
        category: 'sovereign_bonds',
        typicalYield: {es: '2.7% a 3.3% al año', en: '2.7% to 3.3% per year'},
        feeNote: {es: 'Bajo costo en emisión directa o fondo simple', en: 'Low cost held directly or via a simple fund'},
        educationalNote: {es: 'Nivel de cuidado del capital antes de bolsa.', en: 'Capital protection tier before equities.'},
      },
      {
        name: {es: 'Fondo indexado europeo global o S&P 500', en: 'UCITS global or S&P 500 index fund'},
        category: 'index_etf',
        typicalYield: {es: '7% a 8.5% histórico a largo plazo', en: '7% to 8.5% long-term avg'},
        feeNote: {es: '0.07% a 0.15% anual vs. 1.8% en fondos bancarios', en: '0.07% to 0.15% annual fee vs. 1.8% active bank funds'},
        educationalNote: {es: 'Crecimiento a largo plazo tras salir de deudas caras.', en: 'Long-term growth after clearing expensive debt.'},
      },
      {
        name: {es: 'Porción opcional en Bitcoin (máximo 1% a 5%)', en: 'Optional Bitcoin slice (1% to 5% max cap)'},
        category: 'btc_satellite',
        typicalYield: {es: 'Alta variación (±50% al año)', en: 'High volatility (±50% per year)'},
        feeNote: {es: 'Nunca con ahorro de emergencia ni crédito', en: 'Never use emergency cash or borrowed money'},
        educationalNote: {es: 'Solo simulación educativa en el paso 4.', en: 'Optional Step 4 simulation only.'},
      },
    ],
  },
};

export function formatCurrency(amount: number, currency: CurrencyCode, compact = false): string {
  const localeMap: Record<CurrencyCode, string> = {
    USD: 'en-US',
    EUR: 'de-DE',
    COP: 'es-CO',
    MXN: 'es-MX',
    BRL: 'pt-BR',
    ARS: 'es-AR',
    UYU: 'es-UY',
    CLP: 'es-CL',
    PEN: 'es-PE',
    GBP: 'en-GB',
  };
  const zeroDecimal = compact || currency === 'COP' || currency === 'CLP';
  const safeVal = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat(localeMap[currency] ?? 'en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: zeroDecimal ? 0 : 2,
    minimumFractionDigits: zeroDecimal ? 0 : 2,
  }).format(safeVal);
}

/**
 * Default language mapped to a region (used only for initial state & legacy profile migration).
 * Active UI rendering must always read `profile.language` directly.
 */
export function getLanguage(region: RegionCode): LanguageCode {
  return REGION_CONFIGS[region].defaultLanguage;
}

export function getProfileDisplayName(profile: UserProfile, lang: LanguageCode): string {
  if (profile.localizedName) return profile.localizedName[lang];

  const builtInNames: Record<string, LocalizedText> = {
    'My personal profile': {es: 'Mi perfil personal', en: 'My personal profile'},
    'Mi perfil personal': {es: 'Mi perfil personal', en: 'My personal profile'},
    'My FinMentor profile': {es: 'Mi perfil FinMentor', en: 'My FinMentor profile'},
    'Mi perfil FinMentor': {es: 'Mi perfil FinMentor', en: 'My FinMentor profile'},
    'Personal profile': {es: 'Perfil personal', en: 'Personal profile'},
    'Perfil personal': {es: 'Perfil personal', en: 'Personal profile'},
  };
  return builtInNames[profile.name]?.[lang] ?? profile.name;
}

export function getRoleDisplayLabel(profile: UserProfile, lang: LanguageCode): string {
  if (profile.localizedRole) return profile.localizedRole[lang];

  const builtInRoles: Record<string, LocalizedText> = {
    'Analista administrativa · Panamá': {es: 'Analista administrativa · Panamá', en: 'Operations analyst · Panama'},
    'Operations analyst · Panama': {es: 'Analista administrativa · Panamá', en: 'Operations analyst · Panama'},
    'Diseñador independiente y conductor': {es: 'Diseñador independiente y conductor', en: 'Independent designer and driver'},
    'Hogar de 4 personas · Ingreso combinado': {es: 'Hogar de 4 personas · Ingreso combinado', en: '4-person household · Combined income'},
    'Estudiante universitaria y trabajo de medio tiempo': {
      es: 'Estudiante universitaria y trabajo de medio tiempo',
      en: 'College student and part-time worker',
    },
    'Jubilado · Cuidado de ahorros': {es: 'Jubilado · Cuidado de ahorros', en: 'Retiree · Protecting savings'},
    'En búsqueda de empleo · Reimpulso': {es: 'En búsqueda de empleo · Reimpulso', en: 'Job seeker · Fresh start'},
    'Perfil personal': {es: 'Perfil personal', en: 'Personal profile'},
    'Personal profile': {es: 'Perfil personal', en: 'Personal profile'},
    'Perfil personalizado': {es: 'Perfil personalizado', en: 'Custom profile'},
    'Custom profile': {es: 'Perfil personalizado', en: 'Custom profile'},
  };
  if (builtInRoles[profile.roleLabel]) return builtInRoles[profile.roleLabel][lang];

  const separatorIndex = profile.roleLabel.lastIndexOf(' · ');
  if (separatorIndex > -1) {
    const title = profile.roleLabel.slice(0, separatorIndex);
    const region = profile.roleLabel.slice(separatorIndex + 3);
    const mode = (Object.values(PROFILE_MODE_LABELS) as Array<Record<LanguageCode, {title: string; subtitle: string}>>)
      .find((labels) => labels.es.title === title || labels.en.title === title);
    if (mode) {
      const regionLabels: Record<LanguageCode, Record<string, string>> = {
        es: {
          Panama: 'Panamá',
          Spain: 'España',
          Mexico: 'México',
          Brazil: 'Brasil',
          Peru: 'Perú',
        },
        en: {
          Panamá: 'Panama',
          España: 'Spain',
          México: 'Mexico',
          Brasil: 'Brazil',
          Perú: 'Peru',
        },
      };
      const localizedRegion = regionLabels[lang][region] ?? region;
      return `${mode[lang].title} · ${localizedRegion}`;
    }
  }
  return profile.roleLabel;
}

export function getTxDisplayDescription(tx: Transaction, lang: LanguageCode): string {
  return tx.localizedDescription ? tx.localizedDescription[lang] : tx.description;
}

export function getDebtDisplayLabel(debt: DebtAccount, lang: LanguageCode): string {
  return debt.localizedLabel ? debt.localizedLabel[lang] : debt.label;
}

export function getSubDisplayName(sub: SubscriptionItem, lang: LanguageCode): string {
  return sub.localizedName ? sub.localizedName[lang] : sub.name;
}

export const PAY_CYCLE_LABELS: Record<PayCycle, LocalizedText> = {
  quincenal: {es: 'Quincenal (15 y 30)', en: 'Semi-monthly (15th & 30th)'},
  biweekly: {es: 'Cada 2 semanas', en: 'Bi-weekly (26 pays/yr)'},
  monthly_12: {es: 'Mensual (12 pagos al año)', en: 'Monthly (12 pays/yr)'},
  monthly_14: {es: 'Mensual (14 pagas al año)', en: 'Monthly (14 pays/yr)'},
};

export const PROFILE_MODE_LABELS: Record<
  ProfileMode,
  Record<LanguageCode, {title: string; subtitle: string}>
> = {
  salaried: {
    es: {title: 'Asalariado / Individual', subtitle: 'Control claro en cada pago o mes'},
    en: {title: 'Salaried / Individual', subtitle: 'Clear paycheck-to-paycheck plan'},
  },
  household: {
    es: {title: 'Hogar / Familia', subtitle: 'Canasta básica y metas compartidas'},
    en: {title: 'Household / Family', subtitle: 'Grocery benchmarks & shared goals'},
  },
  student: {
    es: {title: 'Joven / Estudiante', subtitle: 'Transporte protegido y cero fugas'},
    en: {title: 'Young Adult / Student', subtitle: 'Protected transit & leak defense'},
  },
  senior: {
    es: {title: 'Adulto mayor / Jubilado', subtitle: 'Cuidar ahorros y evitar estafas'},
    en: {title: 'Retiree / Older adult', subtitle: 'Protect savings & avoid scams'},
  },
  freelancer: {
    es: {title: 'Independiente / Conductor / Negocio', subtitle: 'Tu dinero personal aparte de impuestos'},
    en: {title: 'Freelancer / Driver / Small Biz', subtitle: 'Personal wallet separate from taxes'},
  },
  launchpad: {
    es: {
      title: 'Sin ingresos / Reimpulso',
      subtitle: 'Semanas de respaldo y pasos desde $0',
    },
    en: {
      title: 'Zero-Income / Fresh Start',
      subtitle: 'Weeks of buffer & $0 starter steps',
    },
  },
};

export const CATEGORY_LABELS: Record<TransactionCategory, LocalizedText> = {
  housing_utilities: {
    es: 'Vivienda y servicios (Alquiler, luz, internet)',
    en: 'Housing & utilities (Rent, power, internet)',
  },
  essentials_grocery: {es: 'Supermercado / Canasta básica', en: 'Groceries / Essentials'},
  commute_essential: {
    es: 'Transporte esencial (Metro, bus, gasolina)',
    en: 'Essential commute (Transit, fuel)',
  },
  commute_ondemand: {
    es: 'Viajes y entregas por aplicación',
    en: 'On-demand rides & delivery',
  },
  health_wellness: {es: 'Salud, ejercicio y bienestar', en: 'Health, gym & wellness'},
  fun_fund: {es: 'Fondo de ocio sin culpa', en: 'Guilt-free fun fund'},
  subscriptions: {es: 'Suscripciones digitales', en: 'Digital subscriptions'},
  micro_leak: {es: 'Gastos hormiga / Pequeñas fugas', en: 'Micro-leaks / Small impulse buys'},
  debt_payment: {es: 'Pago de deudas', en: 'Debt payment'},
  business_expense: {es: 'Gasto de trabajo / Negocio', en: 'Business / Work expense'},
  savings: {es: 'Ahorro / Reserva', en: 'Savings / Reserve'},
};

export const OFFLINE_GLOSSARY: GlossaryEntry[] = [
  {
    id: 'gastos_hormiga',
    term: {es: 'Gastos hormiga (Pequeñas fugas)', en: 'Ant Expenses / Micro-Leaks'},
    category: 'informal',
    plainExplanation: {
      es: 'Compras pequeñas y frecuentes (café diario, meriendas, entregas por impulso, comisiones) que parecen mínimas hoy pero suman cientos al año.',
      en: 'Small, frequent purchases (daily takeout coffee, snacks, impulse delivery fees) that feel tiny today but quietly drain hundreds per year.',
    },
    realExample: {
      es: '$3.50 al día en café y meriendas = $105 al mes = $1,260 al año sin darte cuenta.',
      en: '$4/day in impulse snacks & delivery fees = $120/mo = $1,440/yr.',
    },
  },
  {
    id: 'canasta_basica',
    term: {es: 'Canasta básica familiar', en: 'Essential Grocery Basket'},
    category: 'informal',
    plainExplanation: {
      es: 'Alimentos y artículos esenciales del hogar calculados por persona. Separar esto de salidas y restaurantes evita recortar nutrición cuando aprieta el mes.',
      en: 'Core household food and essentials benchmarked per person so you never accidentally underfund nutrition.',
    },
    realExample: {
      es: 'Para un hogar de 3 personas en Panamá, una referencia sana ronda entre $520 y $580 al mes antes de restaurantes.',
      en: 'For a 3-person US household, tracking groceries separately from takeout reveals true food costs right away.',
    },
  },
  {
    id: 'tandas',
    term: {es: 'Tandas / Cuchubales / Susú', en: 'Rotating Savings Circles (Tandas / Susú)'},
    category: 'informal',
    plainExplanation: {
      es: 'Ahorro grupal informal donde cada persona aporta una cuota fija y recibe el pozo por turnos. Ayuda a la disciplina, pero no genera intereses y tiene riesgo si alguien falla.',
      en: 'Informal group savings where members contribute regularly and take turns receiving the pot. Builds discipline, but earns 0% interest and carries trust risk.',
    },
    realExample: {
      es: 'Si recibes el último turno de una tanda sin interés, perdiste meses de rendimiento que pudiste ganar en una cuenta segura.',
      en: 'Receiving the last turn in a circle means lending interest-free when a high-yield account would pay you.',
    },
    redFlag: {
      es: 'Alerta: jamás entres en "tandas digitales" anónimas que prometen duplicar dinero; son esquemas piramidales.',
      en: 'Warning: never join anonymous online "gifting circles" promising guaranteed profits, as those are pyramid schemes.',
    },
  },
  {
    id: 'predatory_loans',
    term: {es: 'Préstamos informales / Gota a gota / Adelantos caros', en: 'Predatory / Payday / Informal Loans'},
    category: 'debt',
    plainExplanation: {
      es: 'Créditos rápidos sin requisitos que cobran 10% a 30% mensual (más de 200% al año). Atrapan al deudor pagando solo intereses.',
      en: 'Fast cash loans charging 10% to 30% per month (over 200% per year), trapping borrowers in endless renewals.',
    },
    realExample: {
      es: 'Pedir $200 al 20% quincenal cuesta $960 en intereses al año solo por mantener viva la deuda.',
      en: 'Borrowing $300 with a $45 bi-weekly fee equals nearly 390% annual interest.',
    },
    redFlag: {
      es: 'Cuidado: nunca uses deuda carísima para gastos diarios sin revisar antes redes de apoyo o venta de artículos sin uso.',
      en: 'Warning: pause and check community or nonprofit resources before signing any triple-digit interest advance.',
    },
  },
  {
    id: 'credit_card_min',
    term: {es: 'Trampa del pago mínimo (Tarjeta de crédito)', en: 'Credit Card Minimum Payment Trap'},
    category: 'debt',
    plainExplanation: {
      es: 'Pagar solo el mínimo cubre casi todo en intereses del banco y apenas baja lo que debes. Puedes tardar 8 a 15 años en saldar una compra común.',
      en: 'Paying only the minimum covers mostly bank interest and barely lowers your balance, stretching a routine purchase into a decade of payments.',
    },
    realExample: {
      es: '$1,500 al 24% de interés anual pagando mínimo de $38 cuesta más de $1,200 extra en intereses.',
      en: '$1,500 at 24% annual interest on minimums costs over $1,200 in extra interest.',
    },
  },
  {
    id: 'compound_interest',
    term: {es: 'Interés compuesto (a favor y en contra)', en: 'Compound Interest (Friend or Foe)'},
    category: 'formal',
    plainExplanation: {
      es: 'Interés calculado sobre el interés acumulado. En deudas al 24% anual trabaja contra ti; en ahorros o fondos a largo plazo multiplica tu dinero con el tiempo.',
      en: 'Interest earned (or charged) on previous interest. At 24% annual interest it works against you; in long-term index funds it multiplies your savings.',
    },
    realExample: {
      es: '$100 al mes al 8% anual durante 20 años: aportas $24,000, pero terminas con cerca de $58,900.',
      en: '$100/mo at 8% per year for 20 years: $24,000 contributed grows to about $58,900.',
    },
  },
  {
    id: 'bonos_soberanos',
    term: {es: 'Bonos del Gobierno / Letras del Tesoro / CETES', en: 'Government Bonds & Treasury Bills'},
    category: 'investing',
    plainExplanation: {
      es: 'Préstamos seguros que haces a un Estado a cambio de un interés conocido. Suelen rendir mucho más que una cuenta bancaria al 0%.',
      en: 'Government-backed short- or medium-term loans paying predictable interest, usually far higher than 0% bank checking.',
    },
    realExample: {
      es: 'Letras del Tesoro de EE.UU. o España y CETES en México son ejemplos educativos de bajo riesgo.',
      en: 'US Treasury Bills or European government bills serve as low-risk cash parking after your 1-month buffer.',
    },
  },
  {
    id: 'sp500_etf',
    term: {es: 'Fondo indexado (ej. S&P 500) y comisiones', en: 'Broad Index Fund / ETF (S&P 500) & Fees'},
    category: 'investing',
    plainExplanation: {
      es: 'Una sola canasta que reúne acciones de cientos de empresas grandes con comisiones muy bajas (0.03% a 0.12% al año frente a 2% de muchos fondos bancarios).',
      en: 'A single low-fee basket holding hundreds of large companies (0.03% to 0.12% yearly fee vs. 2% in many retail bank funds).',
    },
    realExample: {
      es: 'Pagar 2% anual de comisión frente a 0.05% puede comerse casi un tercio de tus ganancias en 25 años.',
      en: 'Paying a 2% annual fee instead of 0.05% can consume nearly a third of your 25-year growth.',
    },
  },
];

export const UI_COPY = {
  es: {
    brand: 'FinMentor',
    disclaimer:
      'Simulaciones únicamente educativas. No sustituye asesoría financiera, fiscal o legal regulada.',
    nav: {
      overview: 'Mi plan',
      ledger: 'Movimientos',
      simulator: 'Simulador',
      teacher: 'Tutor',
      learn: 'Aprende',
      hub: 'Retos',
      about: 'Acerca de',
      privacy: 'Privacidad',
      profile: 'Perfil',
    },
    actions: {
      quickLog: 'Registrar gasto o ingreso',
      switchPersona: 'Cambiar perfil',
      tour: 'Guía rápida',
      exportBackup: 'Descargar copia de seguridad',
      wipeData: 'Borrar mis datos de este equipo',
      installApp: 'Instalar aplicación',
      offlineMode: 'Sin conexión · tus cambios se guardan en este equipo',
      lightThemeLabel: 'Cambiar a modo claro',
      darkThemeLabel: 'Cambiar a modo oscuro',
      languageGroupLabel: 'Elegir idioma',
      countryLabel: 'País y moneda',
    },
    setup: {
      manual: 'Configurar manualmente',
      guided: 'Empezar plan guiado',
      resumeManual: 'Retomar configuración manual',
      resumeGuided: 'Retomar plan guiado',
      fullManual: 'Edición manual completa',
      guidedSetup: 'Plan guiado paso a paso',
      directOverview: 'Ir directo a Mi plan',
      exit: 'Salir de la configuración',
      exitButton: 'Salir',
      savedNote: 'Tu avance se guarda en este equipo. Puedes salir y continuar cuando quieras.',
    },
    alerts: {
      unseenCount: (count: number) =>
        `${count} ${count === 1 ? 'alerta nueva sin revisar.' : 'alertas nuevas sin revisar.'}`,
    },
    floatingTutor: {
      hide: 'Ocultar acceso flotante',
      show: 'Mostrar acceso flotante de Tutor',
      hiddenToast: 'Acceso flotante oculto. Puedes reactivarlo en Ajustes o Tutor.',
      undo: 'Deshacer',
      enabled: 'Activado',
      disabled: 'Desactivado',
      availableOutsideTutor: 'El acceso flotante aparece fuera de la vista Tutor.',
    },
    tutor: {
      suggestions: 'Sugerencias',
      sources: 'Fuentes',
      version: 'Versión',
      effective: 'Vigente',
      onlineAnswer: 'Tutor en línea · resumen agregado',
      offlineAnswer: 'Guía sin conexión',
      thinking: 'Pensando...',
      newChat: 'Nuevo chat',
      openWorkspace: 'Abrir en espacio Tutor',
      close: 'Cerrar panel del tutor',
      menu: 'Más acciones',
      reviewOffer: 'Revisar oferta',
      offerPromptTemplate:
        'Revisa esta oferta antes de firmar. Monto: ..., plazo: ... meses, tasa anual: ...%, cuota mensual: ...',
      emptyGreeting: '¿En qué te puedo ayudar hoy?',
      composerPlaceholder: 'Escribe tu pregunta...',
      offlineStatus: 'Guía disponible sin conexión',
      privacy: 'Privacidad',
      glossary: 'Glosario',
      warnings: {
        local_only:
          'Solo local está activado. Respondiendo con la guía guardada en tu equipo.',
        cloud_provider_unavailable:
          'El tutor en línea no está configurado ahora. Respondiendo con la guía guardada en tu equipo.',
        provider_fallback_offline:
          'El tutor en línea no respondió. Respondiendo con la guía guardada en tu equipo.',
        offline_mode:
          'Modo sin conexión activo. Respondiendo con la guía guardada en tu equipo.',
        local_llm_unavailable:
          'El modelo local no está disponible. Respondiendo con la guía guardada en tu equipo.',
        cloud_fallback_ollama:
          'Usando el modelo local mientras el tutor en la nube no responde.',
        tool_calls_truncated: 'La respuesta se acortó al alcanzar el límite de cálculos.',
        rate_limited:
          'El tutor alcanzó su límite temporal. Mostrando la guía guardada en tu equipo.',
        tutor_unavailable:
          'El tutor en línea no está disponible ahora. Mostrando la guía guardada en tu equipo.',
        network_timeout:
          'Sin conexión o tiempo de espera agotado. Respondiendo con la guía guardada en tu equipo.',
        generic: 'Respondiendo con la guía guardada en tu equipo.',
      },
    },
  },
  en: {
    brand: 'FinMentor',
    disclaimer:
      'Educational simulations only. Not regulated financial, tax, or investment advice.',
    nav: {
      overview: 'My plan',
      ledger: 'Activity',
      simulator: 'Simulator',
      teacher: 'Tutor',
      learn: 'Learn',
      hub: 'Challenges',
      about: 'About & plans',
      privacy: 'Privacy',
      profile: 'Profile',
    },
    actions: {
      quickLog: 'Log expense or income',
      switchPersona: 'Switch profile',
      tour: 'Quick tour',
      exportBackup: 'Download backup copy',
      wipeData: 'Erase my data from this device',
      installApp: 'Install app',
      offlineMode: 'Offline · changes are saved safely on this device',
      lightThemeLabel: 'Switch to light theme',
      darkThemeLabel: 'Switch to dark theme',
      languageGroupLabel: 'Choose language',
      countryLabel: 'Country and currency',
    },
    setup: {
      manual: 'Set up manually',
      guided: 'Start guided setup',
      resumeManual: 'Resume manual setup',
      resumeGuided: 'Resume guided setup',
      fullManual: 'Full manual edit',
      guidedSetup: 'Guided setup',
      directOverview: 'Go straight to My plan',
      exit: 'Exit setup',
      exitButton: 'Exit',
      savedNote: 'Your progress is saved on this device. Leave and continue whenever you like.',
    },
    alerts: {
      unseenCount: (count: number) =>
        `${count} new ${count === 1 ? 'alert' : 'alerts'} to review.`,
    },
    floatingTutor: {
      hide: 'Hide floating access',
      show: 'Show floating Tutor access',
      hiddenToast: 'Floating Tutor access hidden. Restore it in Settings or Tutor.',
      undo: 'Undo',
      enabled: 'On',
      disabled: 'Off',
      availableOutsideTutor: 'The floating access appears outside the Tutor view.',
    },
    tutor: {
      suggestions: 'Suggestions',
      sources: 'Sources',
      version: 'Version',
      effective: 'Effective',
      onlineAnswer: 'Online tutor · aggregated summary',
      offlineAnswer: 'Offline guide',
      thinking: 'Thinking...',
      newChat: 'New chat',
      openWorkspace: 'Open Tutor workspace',
      close: 'Close tutor panel',
      menu: 'More actions',
      reviewOffer: 'Review offer',
      offerPromptTemplate:
        'Review this offer before signing. Amount: ..., term: ... months, annual rate: ...%, monthly payment: ...',
      emptyGreeting: 'What can I help you with today?',
      composerPlaceholder: 'Write your question...',
      offlineStatus: 'Guide available offline',
      privacy: 'Privacy',
      glossary: 'Glossary',
      warnings: {
        local_only: 'Local-Only is on. Answering with the built-in offline guide.',
        cloud_provider_unavailable:
          'The online tutor is not configured right now. Answering with the built-in offline guide.',
        provider_fallback_offline:
          'The online tutor did not respond. Answering with the built-in offline guide.',
        offline_mode: 'Offline mode is on. Answering with the built-in offline guide.',
        local_llm_unavailable:
          'The local model is unavailable. Answering with the built-in offline guide.',
        cloud_fallback_ollama: 'Using the local model while the cloud tutor is unavailable.',
        tool_calls_truncated: 'The answer was shortened after reaching the tool-call limit.',
        rate_limited: 'The tutor hit its temporary limit. Showing the built-in offline guide.',
        tutor_unavailable:
          'The online tutor is unavailable right now. Showing the built-in offline guide.',
        network_timeout:
          'No connection or request timed out. Answering with the built-in offline guide.',
        generic: 'Answering with the built-in offline guide.',
      },
    },
  },
} as const;
