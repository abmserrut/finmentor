import type {
  AnnualPaymentsCount,
  PayCycle,
  CountryPresetCode,
  LanguageCode,
  MentorCitation,
  MentorMode,
  MentorRequest,
  MentorResponse,
  WorkspaceTab,
} from '../types/finance';
import {OFFLINE_GLOSSARY, UI_COPY, formatCurrency, getLanguage} from './i18nService';
import {getCountryPayrollPreset} from './payrollService';
import {formatTutorText} from './tutorTextFormat';

export interface TutorModeTabOption {
  id: MentorMode;
  es: string;
  en: string;
}

export const TUTOR_MODE_TABS: TutorModeTabOption[] = [
  {id: 'concept_teacher', es: 'Explicar concepto', en: 'Explain concept'},
  {id: 'bank_offer', es: 'Revisar oferta bancaria', en: 'Check bank offer'},
  {id: 'habit_coach', es: 'Siguiente paso', en: 'Next step'},
];

export interface ContextualTutorPrompt {
  id: string;
  mode: MentorMode;
  es: string;
  en: string;
}

export const WORKSPACE_TAB_CONTEXT_LABELS: Record<WorkspaceTab, Record<LanguageCode, string>> = {
  overview: {es: 'Inicio', en: 'Overview'},
  ledger: {es: 'Movimientos y archivo', en: 'Activity & import'},
  simulator: {es: 'Simulador y deudas', en: 'Simulator & debt'},
  teacher: {es: 'Tutor', en: 'Tutor workspace'},
  learn: {es: 'Aprende', en: 'Learn'},
  hub: {es: 'Retos y recursos', en: 'Challenges & guides'},
  about: {es: 'Misión y privacidad', en: 'Mission & privacy'},
  privacy: {es: 'Privacidad y datos', en: 'Privacy & data'},
  profile: {es: 'Mi perfil', en: 'My profile'},
};

/**
 * Returns 3 short, context-aware starter prompts adapted to the active workspace screen
 * and selected country preset. Never emits Panama-specific payroll terms outside `PA`.
 */
function getBaseContextualTutorPrompts(
  tab: WorkspaceTab,
  countryCode: CountryPresetCode,
  annualPayments?: AnnualPaymentsCount,
): ContextualTutorPrompt[] {
  if (tab === 'overview') {
    const preset = getCountryPayrollPreset(countryCode);
    const effectivePayments = annualPayments ?? preset.defaultAnnualPayments;

    if (countryCode === 'PA') {
      return [
        {
          id: 'ov_pa_payroll',
          mode: 'concept_teacher',
          es: '¿Cómo se estiman el CSS, Seguro Educativo e ISR en mi salario?',
          en: 'How are CSS, Educational Insurance, and ISR estimated on my pay?',
        },
        {
          id: 'ov_pa_extra',
          mode: 'concept_teacher',
          es:
            effectivePayments === 13
              ? '¿Cómo funciona el décimo tercer mes y qué descuentos lleva?'
              : '¿Cuál es la diferencia entre cobrar bruto y neto cada pago?',
          en:
            effectivePayments === 13
              ? 'How does the 13th-month bonus work and what is deducted?'
              : 'What is the difference between gross and take-home pay?',
        },
        {
          id: 'ov_next_step',
          mode: 'habit_coach',
          es: 'Con mi salario neto actual, ¿cuál es mi mejor primer paso?',
          en: 'With my current take-home pay, what is my best first step?',
        },
      ];
    }

    const primaryEs = preset.labels.primaryDeduction.es;
    const primaryEn = preset.labels.primaryDeduction.en;
    const taxEs = preset.labels.incomeTax.es.replace(/\s*\(retención estimada\)/i, '');
    const taxEn = preset.labels.incomeTax.en.replace(/\s*\(est\.\)/i, '');
    const extraCleanEs = preset.labels.extraPayName.es
      .replace(/\s*\([^)]*pagas[^)]*\)/i, '')
      .trim()
      .toLowerCase();
    const extraCleanEn = preset.labels.extraPayName.en
      .replace(/\s*\([^)]*payments[^)]*\)/i, '')
      .trim()
      .toLowerCase();

    const esConj = /^(?:i|í|hi(?![aeiouáéíóú]))/i.test(taxEs.trim()) ? 'e' : 'y';

    const payrollPrompt: ContextualTutorPrompt =
      countryCode === 'CUSTOM'
        ? {
            id: 'ov_custom_payroll',
            mode: 'concept_teacher',
            es: '¿Cuál es la diferencia entre salario bruto y neto después de deducciones?',
            en: 'What is the difference between gross pay and take-home pay after deductions?',
          }
        : {
            id: `ov_${countryCode.toLowerCase()}_payroll`,
            mode: 'concept_teacher',
            es: `¿Cómo afectan ${primaryEs} ${esConj} ${taxEs} a mi salario neto?`,
            en: `How do ${primaryEn} and ${taxEn} affect my take-home pay?`,
          };

    const extraPayPrompt: ContextualTutorPrompt =
      countryCode === 'ES'
        ? {
            id: 'ov_es_extra',
            mode: 'concept_teacher',
            es: '¿Qué cambia entre cobrar en 14 pagas extras o en 12 prorrateadas?',
            en: 'What changes between 14 payments with extra payouts and 12 prorated ones?',
          }
        : effectivePayments > 12
          ? {
              id: `ov_${countryCode.toLowerCase()}_extra`,
              mode: 'concept_teacher',
              es: `¿Cómo puedo organizar mi ${extraCleanEs} (${effectivePayments} pagas al año)?`,
              en: `How can I plan my ${extraCleanEn} (${effectivePayments} payments/yr)?`,
            }
          : {
              id: `ov_${countryCode.toLowerCase()}_budget`,
              mode: 'concept_teacher',
              es: `¿Cómo reparto mi salario neto en ${preset.countryLabel.es} entre gastos fijos y ocio?`,
              en: `How should I balance essentials and fun fund on my take-home pay in ${preset.countryLabel.en}?`,
            };

    return [
      payrollPrompt,
      extraPayPrompt,
      {
        id: 'ov_next_step',
        mode: 'habit_coach',
        es: 'Con mi salario neto actual, ¿cuál es mi mejor primer paso?',
        en: 'With my current take-home pay, what is my best first step?',
      },
    ];
  }

  if (tab === 'ledger') {
    return [
      {
        id: 'led_excel_dupes',
        mode: 'concept_teacher',
        es: '¿Cómo evitar duplicados al subir una hoja de movimientos o un archivo de Excel?',
        en: 'How do I avoid duplicates when uploading a bank statement table or spreadsheet file?',
      },
      {
        id: 'led_micro_leaks',
        mode: 'habit_coach',
        es: '¿Cómo reducir gastos hormiga sin dejar de disfrutar?',
        en: 'How can I trim small daily leaks without feeling deprived?',
      },
      {
        id: 'led_subs',
        mode: 'concept_teacher',
        es: '¿Cómo funciona rotar suscripciones para ahorrar cada mes?',
        en: 'How does rotating subscriptions save money each month?',
      },
    ];
  }

  if (tab === 'simulator') {
    return [
      {
        id: 'sim_snowball',
        mode: 'concept_teacher',
        es: '¿Qué conviene más: método bola de nieve o avalancha?',
        en: 'Which works better: debt snowball or avalanche?',
      },
      {
        id: 'sim_card_vs_invest',
        mode: 'bank_offer',
        es: '¿Me conviene invertir o pagar primero mi tarjeta al 24%?',
        en: 'Should I invest or pay off my 24% credit card first?',
      },
      {
        id: 'sim_car_loan',
        mode: 'bank_offer',
        es: 'Evalúa un préstamo de auto a 72 meses antes de firmarlo',
        en: 'Review a 72-month car loan offer before signing',
      },
    ];
  }

  if (tab === 'privacy') {
    return [
      {
        id: 'priv_scams',
        mode: 'concept_teacher',
        es: '¿Cómo reconocer una estafa o un préstamo informal abusivo?',
        en: 'How can I spot a loan scam or predatory informal lender?',
      },
      {
        id: 'priv_local_data',
        mode: 'concept_teacher',
        es: '¿Qué se guarda solo en mi equipo y qué se envía al tutor en línea?',
        en: 'What stays on my device versus what is shared with the online tutor?',
      },
      {
        id: 'priv_fine_print',
        mode: 'bank_offer',
        es: '¿Qué revisar en la letra pequeña antes de aceptar una oferta bancaria?',
        en: 'What fine print should I check before accepting a bank offer?',
      },
    ];
  }

  if (tab === 'hub') {
    return [
      {
        id: 'hub_emergency',
        mode: 'habit_coach',
        es: '¿Cómo empiezo un fondo de emergencia si llego justo a fin de mes?',
        en: 'How do I start an emergency fund when money feels tight?',
      },
      {
        id: 'hub_tandas',
        mode: 'concept_teacher',
        es: '¿Cómo funcionan las tandas y qué riesgo tienen?',
        en: 'How do rotating savings circles (tandas) work and what are the risks?',
      },
      {
        id: 'hub_index',
        mode: 'concept_teacher',
        es: 'Explícame un fondo del S&P 500 frente a uno del banco',
        en: 'Explain an S&P 500 index fund vs. a retail bank fund',
      },
    ];
  }

  if (tab === 'learn') {
    return [
      {
        id: 'learn_concept',
        mode: 'concept_teacher',
        es: 'Explícame un concepto financiero con un ejemplo de mi día a día.',
        en: 'Explain a money concept with an example from everyday life.',
      },
      {
        id: 'learn_warning',
        mode: 'bank_offer',
        es: '¿Qué señales de alerta debo revisar antes de aceptar una oferta?',
        en: 'What warning signs should I check before accepting an offer?',
      },
      {
        id: 'learn_action',
        mode: 'habit_coach',
        es: 'Propón un paso pequeño para poner en práctica lo que estoy aprendiendo.',
        en: 'Suggest one small step to put what I am learning into practice.',
      },
    ];
  }

  return [
    {
      id: 'gen_tandas',
      mode: 'concept_teacher',
      es: '¿Cómo funcionan las tandas y qué riesgo tienen?',
      en: 'How do rotating savings circles (tandas) work and what are the risks?',
    },
    {
      id: 'gen_card',
      mode: 'bank_offer',
      es: '¿Me conviene invertir o pagar primero mi tarjeta al 24%?',
      en: 'Should I invest or pay off my 24% credit card first?',
    },
    {
      id: 'gen_index',
      mode: 'concept_teacher',
      es: 'Explícame qué es un fondo del S&P 500 frente a uno del banco',
      en: 'Explain an S&P 500 index fund vs. a retail bank fund',
    },
  ];
}

const TUTOR_SCREEN_TOPICS: Record<
  WorkspaceTab,
  Record<LanguageCode, {concept: string; offer: string; habit: string}>
> = {
  overview: {
    es: {
      concept: 'mi salario neto y presupuesto mensual',
      offer: 'una oferta de crédito que pueda pagar con mi salario neto',
      habit: 'mi presupuesto, gastos esenciales y ahorro',
    },
    en: {
      concept: 'my take-home pay and monthly budget',
      offer: 'a credit offer I can afford on my take-home pay',
      habit: 'my budget, essential costs, and savings',
    },
  },
  ledger: {
    es: {
      concept: 'mis movimientos, gastos pequeños y suscripciones',
      offer: 'una compra financiada o un cargo recurrente en mis movimientos',
      habit: 'mis gastos registrados y suscripciones',
    },
    en: {
      concept: 'my activity, small purchases, and subscriptions',
      offer: 'a financed purchase or recurring charge in my activity',
      habit: 'my tracked spending and subscriptions',
    },
  },
  simulator: {
    es: {
      concept: 'mis deudas y estrategias de pago',
      offer: 'una oferta de préstamo comparada con mis deudas actuales',
      habit: 'mis deudas y próximos pagos',
    },
    en: {
      concept: 'my debts and repayment strategies',
      offer: 'a loan offer compared with my current debts',
      habit: 'my debts and upcoming payments',
    },
  },
  teacher: {
    es: {
      concept: 'mi pregunta para el Tutor y mi conversación anterior',
      offer: 'la oferta bancaria que estoy revisando con el Tutor',
      habit: 'el siguiente paso que acordé con el Tutor',
    },
    en: {
      concept: 'my question for the Tutor and my earlier conversation',
      offer: 'the bank offer I am reviewing with the Tutor',
      habit: 'the next step I planned with the Tutor',
    },
  },
  learn: {
    es: {
      concept: 'los conceptos de Aprende y sus ejemplos cotidianos',
      offer: 'las señales de alerta explicadas en Aprende',
      habit: 'las ideas prácticas y guías de Aprende',
    },
    en: {
      concept: 'the concepts and everyday examples in Learn',
      offer: 'the warning signs explained in Learn',
      habit: 'the practical tips and guides in Learn',
    },
  },
  hub: {
    es: {
      concept: 'los retos y recursos de educación financiera',
      offer: 'una oferta que pueda comparar con los recursos de ayuda disponibles',
      habit: 'mis retos y recursos para avanzar',
    },
    en: {
      concept: 'the financial learning challenges and resources',
      offer: 'an offer I can compare with the available support resources',
      habit: 'my challenges and resources for making progress',
    },
  },
  profile: {
    es: {concept: 'mi perfil financiero y presupuesto', offer: 'un nuevo gasto frente a mi presupuesto', habit: 'ajustar metas y alertas de mi perfil'},
    en: {concept: 'my financial profile and budget', offer: 'a new expense against my configured budget', habit: 'tuning goals and alerts in my profile'},
  },
  about: {
    es: {
      concept: 'cómo se protegen mis datos mientras aprendo finanzas',
      offer: 'una oferta y la información que me pide compartir',
      habit: 'mis prioridades financieras y de privacidad',
    },
    en: {
      concept: 'how my data is protected while I learn about money',
      offer: 'an offer and the information it asks me to share',
      habit: 'my financial and privacy priorities',
    },
  },
  privacy: {
    es: {
      concept: 'mis opciones de privacidad y seguridad financiera',
      offer: 'una oferta sospechosa y sus posibles costos ocultos',
      habit: 'mis ajustes de privacidad y seguridad financiera',
    },
    en: {
      concept: 'my privacy options and financial safety',
      offer: 'a suspicious offer and its possible hidden costs',
      habit: 'my privacy settings and financial safety',
    },
  },
};

function getModeSpecificTutorPrompts(
  tab: WorkspaceTab,
  countryCode: CountryPresetCode,
  annualPayments: AnnualPaymentsCount | undefined,
  mode: MentorMode,
  payCycle?: PayCycle,
): ContextualTutorPrompt[] {
  const preset = getCountryPayrollPreset(countryCode);
  const effectivePayments = annualPayments ?? preset.defaultAnnualPayments;
  const topicEs = TUTOR_SCREEN_TOPICS[tab].es;
  const topicEn = TUTOR_SCREEN_TOPICS[tab].en;
  const hasPanamaThirteenth = countryCode === 'PA' && effectivePayments === 13;
  const scheduleEs =
    payCycle === 'biweekly'
      ? `pagos bisemanales (26 pagos al año) en ${preset.countryLabel.es}`
      : payCycle === 'quincenal'
        ? hasPanamaThirteenth
          ? `pago quincenal (24 pagos al año y décimo tercer mes) en ${preset.countryLabel.es}`
          : `pago quincenal (24 pagos al año) en ${preset.countryLabel.es}`
        : hasPanamaThirteenth
          ? `13 pagos al año en ${preset.countryLabel.es}, incluido el décimo tercer mes`
          : `${effectivePayments} pagos al año en ${preset.countryLabel.es}`;
  const scheduleEn =
    payCycle === 'biweekly'
      ? `bi-weekly pay (26 pays per year) in ${preset.countryLabel.en}`
      : payCycle === 'quincenal'
        ? hasPanamaThirteenth
          ? `semi-monthly pay (24 pays per year plus the 13th-month bonus) in ${preset.countryLabel.en}`
          : `semi-monthly pay (24 pays per year) in ${preset.countryLabel.en}`
        : hasPanamaThirteenth
          ? `13 payments per year in ${preset.countryLabel.en}, including the 13th-month bonus`
          : `${effectivePayments} payments per year in ${preset.countryLabel.en}`;
  const idPrefix = `${tab}_${mode}`;

  if (mode === 'concept_teacher') {
    return [
      {
        id: `${idPrefix}_explain`,
        mode,
        es: `Explícame ${topicEs.concept} con un ejemplo sencillo, considerando ${scheduleEs}.`,
        en: `Explain ${topicEn.concept} with a simple example, considering ${scheduleEn}.`,
      },
      {
        id: `${idPrefix}_compare`,
        mode,
        es: `¿Qué conceptos debo comparar sobre ${topicEs.concept} para tomar una decisión informada con ${scheduleEs}?`,
        en: `Which concepts should I compare about ${topicEn.concept} to make an informed decision with ${scheduleEn}?`,
      },
      {
        id: `${idPrefix}_mistake`,
        mode,
        es: `¿Cuál es el error más común al entender ${topicEs.concept} y cómo lo evito con ${scheduleEs}?`,
        en: `What is the most common mistake when understanding ${topicEn.concept}, and how can I avoid it with ${scheduleEn}?`,
      },
    ];
  }

  if (mode === 'bank_offer') {
    return [
      {
        id: `${idPrefix}_total_cost`,
        mode,
        es: `¿Qué costo total y cuota serían razonables para ${topicEs.offer}, con ${scheduleEs}?`,
        en: `What total cost and payment would be reasonable for ${topicEn.offer}, with ${scheduleEn}?`,
      },
      {
        id: `${idPrefix}_fine_print`,
        mode,
        es: `¿Qué cargos, tasa anual o condiciones debo revisar antes de aceptar ${topicEs.offer}, considerando ${scheduleEs}?`,
        en: `Which fees, annual rate, or terms should I check before accepting ${topicEn.offer}, considering ${scheduleEn}?`,
      },
      {
        id: `${idPrefix}_affordability`,
        mode,
        es: `Ayúdame a detectar señales de alerta y comprobar si puedo pagar ${topicEs.offer} sin atrasarme con ${scheduleEs}.`,
        en: `Help me spot warning signs and check whether I can afford ${topicEn.offer} without falling behind with ${scheduleEn}.`,
      },
    ];
  }

  return [
    {
      id: `${idPrefix}_next_step`,
      mode,
      es: `¿Cuál es un paso pequeño y realista para mejorar ${topicEs.habit}, considerando ${scheduleEs}?`,
      en: `What is one small, realistic step to improve ${topicEn.habit}, considering ${scheduleEn}?`,
    },
    {
      id: `${idPrefix}_weekly_action`,
      mode,
      es: `Propón una acción para esta semana que me ayude a avanzar con ${topicEs.habit} y ${scheduleEs}.`,
      en: `Suggest one action for this week to help me make progress with ${topicEn.habit} and ${scheduleEn}.`,
    },
    {
      id: `${idPrefix}_measure_progress`,
      mode,
      es: `¿Qué puedo revisar sobre ${topicEs.habit} al próximo pago para saber si voy mejorando con ${scheduleEs}?`,
      en: `What can I review about ${topicEn.habit} at my next payday to see whether I am improving with ${scheduleEn}?`,
    },
  ];
}

/**
 * Returns 3 short, context-aware starter prompts for the active screen and mode.
 * Omitting `mode` preserves the original mixed-mode prompts for existing callers.
 */
export function getContextualTutorPrompts(
  tab: WorkspaceTab,
  countryCode: CountryPresetCode,
  annualPayments?: AnnualPaymentsCount,
  mode?: MentorMode,
  payCycle?: PayCycle,
): ContextualTutorPrompt[] {
  return mode
    ? getModeSpecificTutorPrompts(tab, countryCode, annualPayments, mode, payCycle)
    : getBaseContextualTutorPrompts(tab, countryCode, annualPayments);
}

const OFFLINE_SPANISH_MARKERS = new Set([
  'hola', 'buenas', 'buenos', 'estas', 'esta', 'como', 'cuando', 'donde', 'quien',
  'cual', 'cuales', 'que', 'para', 'una', 'uno', 'unas', 'unos', 'por', 'pero',
  'puedo', 'debo', 'debe', 'deberia', 'tengo', 'tienes', 'quiero', 'necesito',
  'hipoteca', 'sueldo', 'salario', 'ahorro', 'ahorrar', 'ahorros', 'deuda', 'deudas',
  'gasto', 'gastos', 'presupuesto', 'dinero', 'prestamo', 'tarjeta', 'tarjetas',
  'alquiler', 'renta', 'cuota', 'interes', 'intereses', 'tasa', 'banco', 'cuenta',
  'recomendable', 'persona', 'vida', 'meses', 'gracias', 'ayuda', 'comprar', 'casa',
]);

const OFFLINE_ENGLISH_MARKERS = new Set([
  'the', 'and', 'what', 'when', 'where', 'which', 'how', 'should', 'would', 'could',
  'mortgage', 'budget', 'savings', 'saving', 'save', 'debt', 'loan', 'credit', 'card',
  'rent', 'groceries', 'grocery', 'expense', 'expenses', 'income', 'salary', 'paycheck',
  'your', 'you', 'are', 'can', 'does', 'need', 'want', 'help', 'hello', 'thanks',
  'with', 'for', 'about', 'month', 'months', 'interest', 'rate', 'house', 'home', 'buy',
]);

const OFFLINE_STOPWORDS = new Set([
  'para', 'como', 'cuando', 'donde', 'quien', 'cual', 'cuales', 'sobre', 'entre',
  'hacer', 'puede', 'puedo', 'debe', 'debo', 'tengo', 'tiene', 'estar', 'estas',
  'esta', 'este', 'esto', 'estos', 'todo', 'todos', 'toda', 'todas', 'persona',
  'personas', 'realmente', 'vida', 'mejor', 'algo', 'pero', 'porque', 'solo',
  'desde', 'hasta', 'bajo', 'etapa', 'condiciones', 'deberia', 'quiero', 'necesito',
  'with', 'without', 'what', 'when', 'where', 'which', 'that', 'this', 'these',
  'those', 'from', 'into', 'your', 'about', 'have', 'should', 'would', 'could',
  'really', 'good', 'best', 'life', 'person', 'people', 'need', 'want', 'help',
  'make', 'does', 'will', 'just', 'some', 'more', 'than', 'money', 'bank', 'monthly',
]);

function normalizeOfflineMatchText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9%]+/g, ' ')
    .trim();
}

export function detectQuestionLanguage(question: string, fallback: LanguageCode): LanguageCode {
  const trimmed = question.trim();
  if (!trimmed) return fallback;
  let esScore = /[áéíóúüñ¿¡]/i.test(trimmed) ? 2 : 0;
  let enScore = 0;
  for (const token of normalizeOfflineMatchText(trimmed).split(/\s+/)) {
    if (OFFLINE_SPANISH_MARKERS.has(token)) esScore += 1;
    if (OFFLINE_ENGLISH_MARKERS.has(token)) enScore += 1;
  }
  if (esScore > enScore) return 'es';
  if (enScore > esScore) return 'en';
  return fallback;
}

export function generateOfflineMentorResponse(
  req: MentorRequest,
  languageOverride?: LanguageCode,
): MentorResponse {
  const lang = detectQuestionLanguage(req.question, languageOverride ?? getLanguage(req.region));
  const q = req.question.toLowerCase();
  const qNorm = normalizeOfflineMatchText(req.question);
  const s = req.anonymizedSummary;
  const curr = s.currency;

  // 0. Short greetings and presence check-ins
  if (
    /^(hola|buenas|buenos dias|buenas tardes|buenas noches|estas|estas ahi|sigues ahi|hi|hello|hey|good morning|good afternoon|good evening|are you there|still there)$/.test(
      qNorm,
    )
  ) {
    return {
      source: 'offline_deterministic',
      mathHighlight: '',
      answer:
        lang === 'es'
          ? 'Sí, estoy aquí en modo local. Cuéntame qué duda financiera tienes (presupuesto, deudas, ahorro o una compra importante) y te ayudo paso a paso.'
          : 'Yes, I am here in local mode. Tell me what financial question is on your mind (budget, debt, savings, or a big purchase) and I will walk through it with you.',
      keyTakeaways: [],
    };
  }


  // 1. Contextual deterministic guides for core everyday questions
  if (/(bola de nieve|snowball|avalancha|avalanche)/.test(q)) {
    return {
      source: 'offline_deterministic',
      mathHighlight:
        lang === 'es'
          ? `Deuda total registrada: ${formatCurrency(s.totalDebt, curr, true)} · Tasa más alta: ${s.highestApr}% anual.`
          : `Total debt tracked: ${formatCurrency(s.totalDebt, curr, true)} · Highest rate: ${s.highestApr}% yearly.`,
      answer:
        lang === 'es'
          ? 'Los dos métodos pagan el mínimo de todas tus deudas y concentran cualquier dinero extra en una sola. Con avalancha atacas primero la tasa de interés más alta (ahorras más dinero total); con bola de nieve liquidas primero el saldo más pequeño (ves victorias rápidas para mantener la motivación).'
          : 'Both strategies pay the minimum on every balance and put every extra unit toward one target. Avalanche pays the highest interest rate first (saves the most money overall); snowball clears the smallest balance first (gives quick wins to stay motivated).',
      keyTakeaways:
        lang === 'es'
          ? [
              'Si tus tasas tienen mucha diferencia (ej. 24% vs. 9%), avalancha ahorra más intereses.',
              'Si te sientes abrumado por varias cuotas pequeñas, bola de nieve da alivio mental más pronto.',
              'Al terminar una deuda, suma esa cuota completa a la siguiente.',
            ]
          : [
              'When interest rates vary widely (e.g., 24% vs. 9%), avalanche saves more in total interest.',
              'When several small bills feel overwhelming, snowball builds early momentum.',
              'Once one debt hits zero, roll its full monthly payment into the next one.',
            ],
    };
  }

  if (/(duplicad|duplicate|excel|xlsx|csv|subir un archivo|uploading an excel)/.test(q)) {
    return {
      source: 'offline_deterministic',
      mathHighlight:
        lang === 'es'
          ? 'Lectura privada temporal · Compatible con hojas de movimientos y archivos de Excel · Comparación por cantidad de compras iguales.'
          : 'Temporary private reading · Supports bank statement tables and Excel files · Matches duplicate rows by count.',
      answer:
        lang === 'es'
          ? 'Cuando subes un extracto en Excel (.xlsx) o una hoja de movimientos, FinMentor lo lee solo en tu navegador, oculta números de cuenta y descarta el archivo original al instante. Si compraste dos cafés iguales el mismo día dentro del mismo archivo, ambos se conservan; solo te avisamos de las filas que ya existían antes para que decidas si omitirlas.'
          : 'When you upload an Excel (.xlsx) or bank statement table, FinMentor reads it strictly inside your browser, hides account numbers, and discards the original file right away. Two real identical purchases on the same day in the same file are kept; only rows already saved earlier are flagged for you to review.',
      keyTakeaways:
        lang === 'es'
          ? [
              'Descarga tu extracto del mes siguiente sin miedo a superponer un par de días.',
              'Revisa la vista previa antes de confirmar para incluir o quitar cualquier coincidencia.',
              'Al exportar tus registros a Excel o una hoja de movimientos, tus textos se limpian para abrirlos de forma segura.',
            ]
          : [
              'Upload overlapping date ranges without duplicating rows already saved.',
              'Check the preview before importing so you decide what stays.',
              'Exported spreadsheets escape formula characters safely without altering negative amounts.',
            ],
    };
  }

  if (/(estafa|scam|abusiv|predatory|informal|gota a gota)/.test(q)) {
    return {
      source: 'offline_deterministic',
      mathHighlight:
        lang === 'es'
          ? 'Alerta rápida: un 10% o 20% mensual equivale a pagar entre 120% y 240% o más en un año.'
          : 'Quick warning: 10% to 20% per month adds up to 120% to 240% or more over a single year.',
      answer:
        lang === 'es'
          ? 'Desconfía de cualquier persona o aplicación que te pida dinero por adelantado para liberar un préstamo, exija acceso a tus contactos o fotos, prometa dinero inmediato sin explicar el costo total o te presione para firmar hoy mismo.'
          : 'Be cautious of any lender or app asking for an upfront fee to release a loan, demanding access to your phone contacts or photos, hiding the total repayment cost, or pressuring you to sign immediately.',
      keyTakeaways:
        lang === 'es'
          ? [
              'Nunca compartas claves bancarias, códigos SMS ni fotos de tu documento por chats no verificados.',
              'Exige siempre tres cifras claras por escrito: monto recibido, cuota y total final a pagar.',
              'Verifica en el regulador oficial de tu país antes de entregar dinero o datos personales.',
            ]
          : [
              'Never share bank passwords, SMS codes, or ID photos in unverified chats.',
              'Ask for three clear numbers in writing: amount received, payment size, and total repaid.',
              'Check your country’s official financial regulator before sending money or personal details.',
            ],
      warningFlag:
        lang === 'es'
          ? 'Ninguna entidad seria te cobra una comisión previa por transferencia para depositar un préstamo.'
          : 'No legitimate lender requires an upfront transfer to unlock a loan payout.',
    };
  }

  if (/(guarda solo en mi equipo|stays on my device|se envía al tutor|shared with the online tutor)/.test(q)) {
    return {
      source: 'offline_deterministic',
      mathHighlight:
        lang === 'es'
          ? '0 contraseñas bancarias · Resumen numérico redondeado · Modo local disponible siempre.'
          : '0 bank passwords · Rounded numeric summary only · Local-only mode always available.',
      answer:
        lang === 'es'
          ? 'Tu perfil, salario, movimientos, deudas y ahorros se guardan en este dispositivo. Si apagas el tutor en línea, nada sale de tu equipo. Al usarlo, se envía tu pregunta y un resumen numérico redondeado (no incluimos tu nombre guardado ni tu lista de comercios). Ocultamos patrones comunes como correos, teléfonos y tarjetas, pero evita escribir nombres propios o datos de cuenta en tu pregunta.'
          : 'Your profile, salary, transactions, debts, and savings stay on this device. With the online tutor off, nothing leaves your browser. When enabled, only your question and a rounded numeric summary are sent (never your saved profile name or merchant list). Common patterns such as emails, phones, and cards are redacted automatically, though you should still avoid typing personal names or account details into a question.',
      keyTakeaways:
        lang === 'es'
          ? [
              'Puedes apagar o encender la ayuda en línea cuando quieras desde Privacidad y datos.',
              'Puedes descargar un respaldo en cualquier momento o borrar toda tu información con un botón.',
              'El glosario y las guías principales siguen funcionando aunque no tengas internet.',
            ]
          : [
              'Turn the online tutor on or off anytime inside Privacy & data.',
              'Export a backup copy whenever you want or erase all saved data in one step.',
              'The glossary and built-in guidance keep working even completely offline.',
            ],
    };
  }

  if (/(rotar suscripciones|rotating subscriptions|suscripciones para ahorrar)/.test(q)) {
    return {
      source: 'offline_deterministic',
      mathHighlight:
        lang === 'es'
          ? `Pequeñas fugas y suscripciones hoy: ${formatCurrency(s.monthlyLeaksAndSubs, curr, true)}/mes (${formatCurrency(s.monthlyLeaksAndSubs * 12, curr, true)}/año).`
          : `Micro-leaks & active subscriptions today: ${formatCurrency(s.monthlyLeaksAndSubs, curr, true)}/mo (${formatCurrency(s.monthlyLeaksAndSubs * 12, curr, true)}/yr).`,
      answer:
        lang === 'es'
          ? 'En lugar de pagar 3 o 4 plataformas de entretenimiento al mismo tiempo, deja activa solo 1 o 2 este mes y pausa las demás. El mes siguiente las alternas: sigues viendo todo lo que te gusta, pero reduces tu gasto mensual a menos de la mitad.'
          : 'Instead of paying for 3 or 4 streaming services at once, keep just 1 or 2 active this month and pause the rest. Swap them next month, and you still enjoy what you love while cutting recurring bills by more than half.',
      keyTakeaways:
        lang === 'es'
          ? [
              'Pausar no es renunciar: tu historial y listas normalmente se guardan meses.',
              'Dirige el dinero liberado directo a tu fondo de emergencia o a tu deuda más cara.',
            ]
          : [
              'Pausing is not giving up. Your profiles and watchlists usually stay saved.',
              'Send the freed amount straight to your safety cushion or highest-interest debt.',
            ],
    };
  }

  if (/(d[eé]cimo tercer|13th-month|seguro educativo|\bcss\b)/.test(q)) {
    return {
      source: 'offline_deterministic',
      mathHighlight:
        lang === 'es'
          ? 'Referencia asalariada en Panamá: CSS 9.75% · Seguro Educativo 1.25% · Décimo: CSS 7.25% y Seguro Educativo exento (0%).'
          : 'Panama salaried reference: CSS 9.75% · Educational Insurance 1.25% · 13th month: 7.25% CSS and Educational Insurance exempt (0%).',
      answer:
        lang === 'es'
          ? 'Estas tasas son editables y orientativas para trabajadores asalariados en Panamá (no aplican a independientes ni a la cuota patronal). El impuesto sobre la renta se estima de forma anualizada sobre 13 partidas y puedes ajustar cada porcentaje desde Editar salario para que coincida con tu talonario.'
          : 'These editable reference rates apply to salaried employees in Panama (excluding self-employed and employer contributions). Income tax is estimated annually over 13 payments, and you can adjust every rate under Edit salary to match your payslip.',
      keyTakeaways:
        lang === 'es'
          ? [
              'Tu presupuesto diario siempre se apoya en el dinero neto que realmente cae en tu cuenta.',
              'El décimo tercer mes se divide en 3 partidas (abril, agosto y diciembre); separar una parte para deudas o emergencias rinde mucho más.',
            ]
          : [
              'Your day-to-day budget always works from the take-home pay that actually hits your account.',
              'Splitting part of each 13th-month installment (April, August, December) toward debt or savings builds progress quickly.',
            ],
    };
  }

  if (
    /(bruto|neto|gross|take-home|deducciones|deductions|imss|inss|irpf|irrf|bps|fonasa|fica|retefuente|retenci[oó]n|aguinaldo|prima|13\.º salario|14 pagas|paga extra|extra payouts|annual bonus|jubilaci[oó]n|obra social)/.test(
      q,
    )
  ) {
    return {
      source: 'offline_deterministic',
      mathHighlight:
        lang === 'es'
          ? `Ingreso neto mensual estimado en tu presupuesto: ${formatCurrency(s.monthlyIncome, curr, true)}.`
          : `Estimated monthly take-home pay in your budget: ${formatCurrency(s.monthlyIncome, curr, true)}.`,
      answer:
        lang === 'es'
          ? 'El salario bruto es el monto acordado antes de aportes de seguridad social, impuestos y descuentos personales. El salario neto es lo que realmente recibes para vivir. FinMentor siempre organiza tus gastos sobre tu neto y usa tasas referenciales editables para que puedas copiar los porcentajes exactos de tu propio recibo.'
          : 'Gross pay is your salary before social security, income tax withholdings, and personal deductions. Take-home (net) pay is what actually reaches your account. FinMentor always builds your budget on net pay using editable reference rates you can match directly to your payslip.',
      keyTakeaways:
        lang === 'es'
          ? [
              'Si recibes paga extra anual (13 o 14 pagas), úsala como impulso para deudas, emergencias o metas en lugar de cubrir gastos fijos diarios.',
              'Si prefieres no estimar porcentajes, elige "Sé lo que recibo neto" al editar tu salario.',
              'Agrega descuentos personales fijos o en porcentaje (seguro privado, ahorro o préstamos por nómina) para ver tu margen real.',
            ]
          : [
              'If you receive extra annual payouts (13 or 14 payments/yr), treat them as boosters for savings or debt instead of covering fixed monthly bills.',
              'If you prefer skipping tax percentages, pick "I know my take-home" when editing your salary.',
              'Add fixed or percentage personal deductions (private health plan, retirement, or payroll loans) to see your true breathing room.',
            ],
    };
  }

  // 2. Bank offer / Devil's Advocate scenarios
  const bankOfferPattern =
    /(?:24%|72\s*(?:meses|months)|(?:^|[^\p{L}\p{N}])(?:loan|loans|prestamo|préstamo|prestamos|préstamos|car|cars|auto|autos|bnpl|cuota|cuotas|credit card|tarjeta|tarjetas)(?=$|[^\p{L}\p{N}]))/iu;
  const autoLoanPattern =
    /(?:72\s*(?:meses|months)|(?:^|[^\p{L}\p{N}])(?:car|cars|auto|autos|coche|vehiculo|vehículo)(?=$|[^\p{L}\p{N}]))/iu;
  if (req.mode === 'bank_offer' || bankOfferPattern.test(q)) {
    const hasHighDebt = s.highestApr >= 15 && s.totalDebt > 0;
    if (autoLoanPattern.test(q)) {
      const examplePrincipal = s.currency === 'MXN' ? 280000 : 18000;
      const sixYrRate = 0.11;
      const monthlyRate = sixYrRate / 12;
      const payment72 = (examplePrincipal * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -72));
      const totalPaid72 = payment72 * 72;
      const interest72 = totalPaid72 - examplePrincipal;

      return {
        source: 'offline_deterministic',
        mathHighlight:
          lang === 'es'
            ? `Ejemplo a 72 meses (11% de interés anual) sobre ${formatCurrency(examplePrincipal, curr, true)}: pagas ${formatCurrency(interest72, curr, true)} extra solo en intereses.`
            : `72-month example (11% annual interest) on ${formatCurrency(examplePrincipal, curr, true)}: you pay ${formatCurrency(interest72, curr, true)} extra in interest alone.`,
        answer:
          lang === 'es'
            ? 'Revisión crítica de oferta: un préstamo de auto a 72 meses baja la cuota para que parezca cómoda en tu pago, pero te compromete 6 años pagando intereses mientras el vehículo pierde valor. Pregunta siempre el costo total a pagar y si cobran penalidad por abonar antes.'
            : 'Honest second opinion: a 72-month auto loan shrinks the monthly payment so it feels painless on payday, but locks you into 6 years of interest while the car loses value. Always ask for the total amount repaid and whether early payments carry a fee.',
        keyTakeaways:
          lang === 'es'
            ? [
                'Pide la tabla completa de pagos antes de firmar.',
                'Compara cuota, seguro y mantenimiento contra tu dinero libre (' +
                  formatCurrency(Math.max(0, s.monthlyIncome - s.monthlyEssentials), curr, true) +
                  ' al mes).',
                'Acortar el plazo a 36 o 48 meses ahorra miles en intereses.',
              ]
            : [
                'Ask for the full payment schedule before signing.',
                'Compare payment, full insurance, and fuel against your free cashflow.',
                'Shortening to 36 to 48 months or choosing a reliable used car saves thousands.',
              ],
        warningFlag:
          lang === 'es'
            ? 'Atención a cuotas llamativas que esconden seguros obligatorios o cargos de apertura.'
            : 'Watch out for low teaser monthly quotes that leave out required insurance or closing fees.',
      };
    }

    if (/(24%|invest|invertir|tarjeta|credit card)/.test(q) || hasHighDebt) {
      const rateLabel = Math.max(24, s.highestApr);
      return {
        source: 'offline_deterministic',
        mathHighlight:
          lang === 'es'
            ? `Pagar una deuda al ${rateLabel}% anual equivale a ganar ${rateLabel}% seguro al año sin riesgo.`
            : `Paying off ${rateLabel}% yearly debt equals a guaranteed ${rateLabel}% risk-free return.`,
        answer:
          lang === 'es'
            ? 'Ninguna inversión segura rinde 24% al año sin riesgo, pero cada pago extra a una tarjeta cara te ahorra exactamente ese interés en contra. Primero junta 1 mes de gastos básicos y luego ataca la deuda con interés más alto.'
            : 'No safe investment reliably beats 24% yearly interest. First build a 1-month basic cushion so surprises do not go back on the card, then focus extra payments on the highest-interest debt.',
        keyTakeaways:
          lang === 'es'
            ? [
                `Tu deuda actual es ${formatCurrency(s.totalDebt, curr, true)} (tasa más alta: ${s.highestApr}% anual).`,
                s.emergencyMonths === null
                  ? 'Respaldo actual: aún sin gastos esenciales registrados para calcularlo.'
                  : `Respaldo actual: ${s.emergencyMonths} meses de gastos básicos.`,
                'Quitar deudas caras va antes que invertir en bolsa o cripto.',
              ]
            : [
                `Current debt: ${formatCurrency(s.totalDebt, curr, true)} (highest rate: ${s.highestApr}% yearly).`,
                s.emergencyMonths === null
                  ? 'Current cushion: no essential expenses logged yet to calculate it.'
                  : `Current cushion: ${s.emergencyMonths} months of essentials.`,
                'Clearing expensive debt comes before stock funds or crypto.',
              ],
      };
    }

    return {
      source: 'offline_deterministic',
      mathHighlight:
        lang === 'es'
          ? 'Regla práctica: Costo total = (Cuota × Meses) + Cargos iniciales.'
          : 'Rule of thumb: Total cost = (Payment × Months) + Upfront fees.',
      answer:
        lang === 'es'
          ? 'Antes de aceptar un préstamo bancario o compra en cuotas, suma cuánto habrás pagado al final del plazo y revisa si tu vivienda y comida siguen cubiertas si tus ingresos bajan.'
          : 'Before accepting any bank loan or installment plan, add up the total amount repaid at the end and make sure rent and groceries stay safe if your income dips.',
      keyTakeaways:
        lang === 'es'
          ? [
              'Pregunta si existe penalidad por pagar antes de tiempo.',
              'Compara siempre el interés anual total, no solo el porcentaje mensual.',
              'Nunca comprometas dinero de alquiler o comida en cuotas nuevas.',
            ]
          : [
              'Ask whether paying off early carries any penalty.',
              'Compare the total yearly interest rate, not just a monthly teaser figure.',
              'Never pledge rent or grocery money toward optional financing.',
            ],
    };
  }

  // 2b. Mortgage / home-buying readiness guide
  if (/\b(hipoteca|hipotecas|mortgage|mortgages|comprar casa|buy a house|home loan)\b/.test(qNorm)) {
    return {
      source: 'offline_deterministic',
      mathHighlight:
        lang === 'es'
          ? 'Guía rápida: cuota de vivienda <= 30% del ingreso, fondo de emergencia de 3 a 6 meses y deudas totales bajo control.'
          : 'Rule of thumb: housing payment <= 30% of income, 3 to 6 months emergency savings, and manageable total debt.',
      answer:
        lang === 'es'
          ? 'Una hipoteca conviene cuando tienes ingresos estables, poca deuda de intereses altos, un fondo de emergencia intacto y ahorros suficientes para la cuota inicial y los gastos de cierre. También importa que planees quedarte varios años en esa vivienda para amortizar los costos iniciales.'
          : 'A mortgage usually makes sense when your income is steady, high-interest debt is low, your emergency fund stays intact, and you have saved enough for the down payment and closing costs. Planning to stay in the home for several years also helps absorb upfront fees.',
      keyTakeaways:
        lang === 'es'
          ? [
              'Evita usar tu fondo de emergencia completo para la cuota inicial.',
              'Incluye seguros, impuestos y mantenimiento en tu cálculo mensual real.',
              'Confirma condiciones e impuestos locales con un asesor calificado antes de firmar.',
            ]
          : [
              'Avoid draining your entire emergency cushion for the down payment.',
              'Include insurance, taxes, and maintenance in your true monthly housing cost.',
              'Confirm local terms and taxes with a qualified advisor before signing.',
            ],
    };
  }

  // 3. Concept Teacher (Strict whole-word glossary term match)
  const meaningfulTokens = qNorm
    .split(/\s+/)
    .filter((token) => token.length >= 4 && !OFFLINE_STOPWORDS.has(token));
  const matchedGlossary = OFFLINE_GLOSSARY.find((entry) => {
    const termNorm = normalizeOfflineMatchText(`${entry.term.es} ${entry.term.en}`);
    const termWords = new Set(termNorm.split(/\s+/).filter((w) => w.length >= 4 && !OFFLINE_STOPWORDS.has(w)));
    if (termWords.size === 0) return false;
    return meaningfulTokens.some((token) => termWords.has(token));
  });

  if (matchedGlossary) {
    return {
      source: 'offline_deterministic',
      mathHighlight: matchedGlossary.realExample[lang],
      answer: matchedGlossary.plainExplanation[lang],
      keyTakeaways: [
        lang === 'es'
          ? `Tema: ${matchedGlossary.term.es}`
          : `Topic: ${matchedGlossary.term.en}`,
        matchedGlossary.realExample[lang],
      ],
      warningFlag: matchedGlossary.redFlag ? matchedGlossary.redFlag[lang] : undefined,
    };
  }

  // 4. Default habit coach / next step
  if (req.profileMode === 'launchpad') {
    const weeks =
      s.monthlyEssentials > 0 && s.emergencyMonths !== null
        ? Math.round(s.emergencyMonths * 4.33 * 10) / 10
        : null;
    return {
      source: 'offline_deterministic',
      mathHighlight:
        weeks === null
          ? lang === 'es'
            ? 'Aún faltan gastos esenciales registrados para estimar tus semanas de respaldo.'
            : 'Essential expenses are still needed to estimate your weeks of breathing room.'
          : lang === 'es'
            ? `Respaldo estimado hoy: unas ${weeks} semanas de gastos básicos.`
            : `Estimated buffer today: about ${weeks} weeks of basic bills.`,
      answer:
        lang === 'es'
          ? 'Cuando estás sin ingresos, tu única prioridad es alargar tus semanas de estabilidad sin caer en préstamos informales caros. Protege vivienda, comida y transporte para entrevistas; pausa suscripciones y avanza con una acción de $0.'
          : 'While between jobs, your main priority is extending your weeks of breathing room without turning to costly cash advances. Protect housing, groceries, and interview transit while taking simple $0 starter steps.',
      keyTakeaways:
        lang === 'es'
          ? [
              'Revisa los 4 pasos desde $0 en tu pantalla de Inicio.',
              'Explora los cursos públicos gratuitos en Retos y recursos.',
              'Evita préstamos rápidos de 10% a 20% mensual.',
            ]
          : [
              'Follow the 4 zero-cost starter steps on your Overview screen.',
              'Explore free public and nonprofit courses under Challenges & guides.',
              'Stay away from triple-digit cash advances or online gifting circles.',
            ],
    };
  }

  return {
    source: 'offline_deterministic',
    mathHighlight:
      lang === 'es'
        ? `Pequeñas fugas y suscripciones activas: ${formatCurrency(s.monthlyLeaksAndSubs, curr, true)} al mes (${formatCurrency(s.monthlyLeaksAndSubs * 12, curr, true)} al año).`
        : `Micro-leaks & active subscriptions: ${formatCurrency(s.monthlyLeaksAndSubs, curr, true)}/mo (${formatCurrency(s.monthlyLeaksAndSubs * 12, curr, true)}/yr).`,
    answer:
      lang === 'es'
        ? 'Tu siguiente paso más inteligente no es dejar de disfrutar ni recortar salud: pausa las suscripciones que no usas este mes y separa una cantidad fija en cada cobro para tu colchón o tu deuda más cara.'
        : 'Your smartest next move does not require extreme cutbacks: pause subscriptions you are not watching this month and set aside a steady slice of each paycheck for your safety cushion or most expensive debt.',
    keyTakeaways:
      lang === 'es'
        ? [
            s.emergencyMonths === null
              ? 'Respaldo actual: aún sin gastos esenciales registrados para calcularlo.'
              : `Respaldo actual: ${s.emergencyMonths} meses de gastos básicos.`,
            'Mantén protegidos tu salud y tu fondo de ocio sin culpa.',
            'Abre el Simulador para ver cuántos meses ahorras redirigiendo pequeñas fugas.',
          ]
        : [
            s.emergencyMonths === null
              ? 'Current cushion: no essential expenses logged yet to calculate it.'
              : `Current cushion: ${s.emergencyMonths} months of basic expenses.`,
            'Keep health & wellness and your guilt-free fun fund protected.',
            'Open the Simulator to see how redirecting micro-leaks speeds up debt payoff.',
          ],
  };
}

/**
 * Calls POST /api/mentor preserving the strict standardized MentorRequest contract
 * (`{ mode, region, profileMode, question, anonymizedSummary }`).
 */
function passesLuhn(digits: string): boolean {
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let digit = Number(digits[i]);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

export function redactPromptPii(input: string): {cleaned: string; redactedCount: number} {
  let redactedCount = 0;
  const mark = (tag: string) => () => {
    redactedCount += 1;
    return tag;
  };
  const cleaned = input
    .replace(/\b[A-Z]{2}\d{2}[A-Z0-9]{10,24}\b/gi, mark('[CUENTA]'))
    .replace(/\b\d(?:[ -]?\d){12,18}\b/g, (match) => {
      const digits = match.replace(/[ -]/g, '');
      if (passesLuhn(digits)) {
        redactedCount += 1;
        return '[TARJETA]';
      }
      if (!/[ -]/.test(match)) {
        redactedCount += 1;
        return '[CUENTA]';
      }
      return match;
    })
    .replace(/\b\d{10,12}\b/g, mark('[CUENTA]'))
    .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, mark('[EMAIL]'))
    .replace(/(?:\+\d{1,3}[\s.-]+(?:\d{2,4}[\s.-]+)?\d{3,4}[\s.-]\d{4}\b|\(\d{2,4}\)[\s.-]?\d{3,4}[\s.-]\d{4}\b|\b\d{3}[\s.-]\d{3}[\s.-]\d{4}\b|\b\d{3,4}[.-]\d{3,4}[.-]\d{4}\b)/g, mark('[TELEFONO]'));
  return {cleaned, redactedCount};
}

export const MAX_TUTOR_HISTORY_TURNS = 10;
export const MAX_TUTOR_HISTORY_CONTENT_CHARS = 2000;

export interface TutorHistoryTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface TutorApiRequest {
  question: string;
  lang: LanguageCode;
  region: string;
  localOnly: false;
  useLocalLlm: false;
  history?: TutorHistoryTurn[];
}

export interface TutorApiCitation {
  id?: string;
  title?: string;
  version?: string;
  effectiveDate?: string;
  sourceTitle?: string;
  score?: number;
}

export interface TutorApiToolResult {
  name?: string;
  ok?: boolean;
  output?: Record<string, unknown> | null;
  error?: string | null;
}

export interface TutorApiResponse {
  answer?: string;
  source?: string;
  citations?: TutorApiCitation[];
  toolResults?: TutorApiToolResult[];
  warningFlag?: string | null;
  disclaimer?: string;
}

const TUTOR_API_PATH = '/api/v1/tutor/ask';
export const TUTOR_API_TIMEOUT_MS = 60_000;
export const LOCAL_MENTOR_TIMEOUT_MS = 18_000;

export function resolveTutorRequestTimeoutMs(useTutorApi: boolean): number {
  return useTutorApi ? TUTOR_API_TIMEOUT_MS : LOCAL_MENTOR_TIMEOUT_MS;
}

function resolveTutorApiUrl(): string | undefined {
  try {
    const env = import.meta.env as Record<string, string | undefined> | undefined;
    const raw = env?.VITE_TUTOR_API_URL;
    if (typeof raw !== 'string') {
      return undefined;
    }
    const trimmed = raw.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  } catch {
    return undefined;
  }
}

export function sanitizeTutorHistory(history?: TutorHistoryTurn[]): TutorHistoryTurn[] {
  if (!Array.isArray(history)) return [];
  const cleaned: TutorHistoryTurn[] = [];
  for (const turn of history) {
    if (!turn || (turn.role !== 'user' && turn.role !== 'assistant')) continue;
    if (typeof turn.content !== 'string') continue;
    const plain = formatTutorText(turn.content).trim();
    if (!plain) continue;
    const redacted = redactPromptPii(plain).cleaned.trim().slice(0, MAX_TUTOR_HISTORY_CONTENT_CHARS);
    if (!redacted) continue;
    cleaned.push({role: turn.role, content: redacted});
  }
  return cleaned.slice(-MAX_TUTOR_HISTORY_TURNS);
}

export function buildTutorApiRequest(
  safeRequest: MentorRequest,
  activeLang: LanguageCode,
  history?: TutorHistoryTurn[],
): TutorApiRequest {
  const sanitizedHistory = sanitizeTutorHistory(history);
  return {
    question: safeRequest.question,
    lang: activeLang,
    region: safeRequest.region,
    localOnly: false,
    useLocalLlm: false,
    ...(sanitizedHistory.length > 0 ? {history: sanitizedHistory} : {}),
  };
}

function summarizeToolResults(
  toolResults: TutorApiToolResult[] | undefined,
  activeLang: LanguageCode,
): string | undefined {
  if (!Array.isArray(toolResults)) {
    return undefined;
  }
  for (const result of toolResults) {
    if (!result || result.ok === false) {
      continue;
    }
    const output = result.output;
    if (!output || typeof output !== 'object') {
      continue;
    }
    for (const key of ['summary', 'mathHighlight', 'highlight']) {
      const candidate = output[key];
      if (typeof candidate === 'string' && candidate.trim().length > 0) {
        return candidate.trim();
      }
    }
    const netMonthly = output.netMonthly;
    if (typeof netMonthly === 'string' && netMonthly.trim().length > 0) {
      return activeLang === 'es'
        ? `Salario neto mensual: ${netMonthly.trim()}`
        : `Net monthly pay: ${netMonthly.trim()}`;
    }
    const netCashflow = output.netMonthlyCashflow;
    if (typeof netCashflow === 'string' && netCashflow.trim().length > 0) {
      return activeLang === 'es'
        ? `Flujo neto mensual: ${netCashflow.trim()}`
        : `Net monthly cashflow: ${netCashflow.trim()}`;
    }
    const avalanche = output.avalanche;
    if (avalanche && typeof avalanche === 'object') {
      const months = (avalanche as Record<string, unknown>).monthsToPayoff;
      if (typeof months === 'number' || typeof months === 'string') {
        return activeLang === 'es'
          ? `Meses para liquidar la deuda: ${String(months)}`
          : `Months to pay off debt: ${String(months)}`;
      }
    }
  }
  return undefined;
}

const RAW_WARNING_FLAG_PATTERN = /^[a-z][a-z0-9_]*$/;

export function mapTutorWarningFlag(
  rawFlag: string | null | undefined,
  activeLang: LanguageCode,
): string | undefined {
  const value = typeof rawFlag === 'string' ? rawFlag.trim() : '';
  if (!value) {
    return undefined;
  }
  const warnings = UI_COPY[activeLang].tutor.warnings as Record<string, string>;
  const normalized = value.toLowerCase();
  if (Object.prototype.hasOwnProperty.call(warnings, normalized)) {
    return warnings[normalized];
  }
  if (RAW_WARNING_FLAG_PATTERN.test(value)) {
    return warnings.generic;
  }
  return value;
}

export const getTutorWarningMessage = mapTutorWarningFlag;

function mapTutorCitations(citations: TutorApiCitation[] | undefined): MentorCitation[] {
  if (!Array.isArray(citations)) {
    return [];
  }
  const mapped: MentorCitation[] = [];
  for (const citation of citations) {
    if (!citation || typeof citation !== 'object') {
      continue;
    }
    const rawTitle =
      typeof citation.title === 'string' && citation.title.trim().length > 0
        ? citation.title
        : typeof citation.sourceTitle === 'string'
          ? citation.sourceTitle
          : '';
    const title = rawTitle.trim();
    if (!title) {
      continue;
    }
    const clean: MentorCitation = {title};
    if (typeof citation.id === 'string' && citation.id.trim()) {
      clean.id = citation.id.trim();
    }
    if (typeof citation.version === 'string' && citation.version.trim()) {
      clean.version = citation.version.trim();
    }
    if (typeof citation.effectiveDate === 'string' && citation.effectiveDate.trim()) {
      clean.effectiveDate = citation.effectiveDate.trim();
    }
    if (typeof citation.sourceTitle === 'string' && citation.sourceTitle.trim()) {
      clean.sourceTitle = citation.sourceTitle.trim();
    }
    if (typeof citation.score === 'number' && Number.isFinite(citation.score)) {
      clean.score = citation.score;
    }
    mapped.push(clean);
  }
  return mapped;
}

export function mapTutorApiResponse(
  data: TutorApiResponse,
  fallback: MentorResponse,
  activeLang: LanguageCode,
): MentorResponse {
  const hasRawAnswer = typeof data.answer === 'string' && data.answer.trim().length > 0;
  const formattedAnswer = hasRawAnswer ? formatTutorText(data.answer!.trim()) : '';
  const hasAnswer = formattedAnswer.length > 0;
  const answer = hasAnswer ? formattedAnswer : formatTutorText(fallback.answer);
  const isOfflineRag = data.source === 'offline_rag';
  const mappedCitations = mapTutorCitations(data.citations);
  const toolSummary = summarizeToolResults(data.toolResults, activeLang);
  const mathHighlight = toolSummary ? formatTutorText(toolSummary.trim()) : '';
  return {
    answer,
    keyTakeaways:
      isOfflineRag && !hasAnswer
        ? fallback.keyTakeaways.map((item) => formatTutorText(item)).filter(Boolean)
        : [],
    mathHighlight,
    warningFlag: mapTutorWarningFlag(data.warningFlag, activeLang),
    ...(mappedCitations.length > 0 ? {citations: mappedCitations} : {}),
    source: isOfflineRag ? 'offline_deterministic' : 'gemini_api',
  };
}

export async function askFinMentor(
  request: MentorRequest,
  aiEnabled: boolean,
  language?: LanguageCode,
  localOnly = false,
  history: TutorHistoryTurn[] = [],
): Promise<MentorResponse> {
  const activeLang = language ?? getLanguage(request.region);
  const isOnline = typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean' ? navigator.onLine : true;
  if (localOnly) {
    return generateOfflineMentorResponse(request, activeLang);
  }
  if (!aiEnabled || !isOnline) {
    return generateOfflineMentorResponse(request, activeLang);
  }

  const {cleaned} = redactPromptPii(request.question);
  const safeRequest: MentorRequest = {...request, question: cleaned};
  const sanitizedHistory = sanitizeTutorHistory(history);
  const tutorApiUrl = resolveTutorApiUrl();
  const useTutorApi = Boolean(tutorApiUrl && tutorApiUrl.includes(TUTOR_API_PATH));
  const endpoint = useTutorApi && tutorApiUrl ? tutorApiUrl : '/api/mentor';
  const payload = useTutorApi
    ? buildTutorApiRequest(safeRequest, activeLang, sanitizedHistory)
    : safeRequest;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), resolveTutorRequestTimeoutMs(useTutorApi));

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!res.ok) {
      const errData = (await res.json().catch(() => ({}))) as {error?: unknown; detail?: unknown};
      const fallback = generateOfflineMentorResponse(safeRequest, activeLang);
      const apiError =
        typeof errData.error === 'string'
          ? errData.error
          : typeof errData.detail === 'string'
            ? errData.detail
            : undefined;
      return {
        ...fallback,
        warningFlag:
          mapTutorWarningFlag(apiError, activeLang) ??
          mapTutorWarningFlag(res.status === 429 ? 'rate_limited' : 'tutor_unavailable', activeLang),
      };
    }

    if (useTutorApi) {
      const data = (await res.json()) as TutorApiResponse;
      const fallback = generateOfflineMentorResponse(safeRequest, activeLang);
      return mapTutorApiResponse(data, fallback, activeLang);
    }

    const data = (await res.json()) as Partial<MentorResponse>;
    const mappedWarning = mapTutorWarningFlag(data.warningFlag, activeLang);
    const fallback = generateOfflineMentorResponse(safeRequest, activeLang);
    const source = data.source === 'offline_deterministic' ? 'offline_deterministic' : 'gemini_api';
    const answer = typeof data.answer === 'string' && data.answer.trim()
      ? formatTutorText(data.answer.trim())
      : fallback.answer;
    const rawHighlight = typeof data.mathHighlight === 'string'
      ? formatTutorText(data.mathHighlight.trim())
      : '';
    const fallbackHighlight = formatTutorText(fallback.mathHighlight.trim());
    const mathHighlight = rawHighlight && rawHighlight !== fallbackHighlight ? rawHighlight : '';
    const rawTakeaways = Array.isArray(data.keyTakeaways)
      ? data.keyTakeaways
          .map((item) => (typeof item === 'string' ? formatTutorText(item.trim()) : ''))
          .filter((item) => item.length > 0)
      : [];
    const fallbackTakeaways = fallback.keyTakeaways.map((item) => formatTutorText(item.trim()));
    const matchesFallbackTakeaways =
      rawTakeaways.length === fallbackTakeaways.length &&
      rawTakeaways.every((item, index) => item === fallbackTakeaways[index]);
    const keyTakeaways = source === 'gemini_api' && matchesFallbackTakeaways ? [] : rawTakeaways;
    return {
      answer,
      keyTakeaways,
      mathHighlight,
      ...(mappedWarning ? {warningFlag: mappedWarning} : {}),
      ...(Array.isArray(data.citations) ? {citations: data.citations} : {}),
      source,
    };
  } catch {
    const fallback = generateOfflineMentorResponse(safeRequest, activeLang);
    return {
      ...fallback,
      warningFlag: mapTutorWarningFlag('network_timeout', activeLang),
    };
  } finally {
    clearTimeout(timer);
  }
}
