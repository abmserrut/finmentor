import type {DebtStrategy, PaycheckCycle} from '../services/landingExamples';

export type LandingLang = 'en' | 'es';
export type LandingTheme = 'dark' | 'light';

export const LANDING_LANGUAGE_STORAGE_KEY = 'finmentor_landing_language';
export const LANDING_THEME_STORAGE_KEY = 'finmentor_landing_theme';
export const LANDING_DEFAULT_THEME: LandingTheme = 'dark';
export const LANDING_THEME_VALUES = ['light', 'dark'] as const;

export type EnvelopeExampleCategory =
  | 'essentials_grocery'
  | 'commute_essential'
  | 'fun_fund';

export const LANDING_ENGLISH_DISCLAIMER =
  'Educational simulations only. Not regulated financial, tax, or investment advice.';

/**
 * Internal routes used by landing CTAs and chips.
 * App.tsx reads ?autostart=1 only when no saved workspace exists, so existing
 * local data is never replaced, and no prompt is sent to the Tutor automatically.
 */
export const LANDING_LINKS = {
  top: '#top',
  demo: '/app?autostart=1',
  openApp: '/app',
  tutor: '/tutor?autostart=1',
  paycheck: '/overview?autostart=1',
  debts: '/simulator?autostart=1',
  importMovements: '/ledger?autostart=1',
  commute: '/overview?autostart=1',
  privacy: '/privacy',
  about: '/about',
} as const;

export type AudienceId =
  | 'salaried'
  | 'freelancers'
  | 'families'
  | 'students'
  | 'retirees'
  | 'fresh_start';

export type PrivacyId = 'bank_free' | 'local_only' | 'statements' | 'device_first';

export interface LandingCopy {
  meta: {title: string; description: string};
  skipLink: string;
  header: {
    navLabel: string;
    nav: {
      walkthrough: string;
      howItWorks: string;
      audiences: string;
      privacy: string;
      faq: string;
    };
    languageLabel: string;
    themeLabel: string;
    demo: string;
    openApp: string;
    openAppShort: string;
  };
  hero: {
    eyebrow: string;
    titleLines: [string, string, string];
    description: string;
    promptLabel: string;
    promptButton: string;
    promptNote: string;
    placeholders: string[];
    chipsLabel: string;
    chips: {id: 'paycheck' | 'debts' | 'import' | 'commute'; label: string}[];
    facts: string[];
  };
  walkthrough: {
    kicker: string;
    title: string;
    description: string;
    badge: string;
    sceneTitle: string;
    sceneSubtitle: string;
    progressLabel: string;
    playLabel: string;
    pauseLabel: string;
    captionsButtonLabel: string;
    captionsToggleLabel: string;
    captionsTrackLabel: string;
    chaptersTranscriptLabel: string;
    chapters: {time: string; label: string}[];
    captionsTitle: string;
    captions: {time: string; text: string}[];
    note: string;
  };
  manifesto: {
    kicker: string;
    title: string;
    paragraphs: string[];
    pillars: {title: string; body: string}[];
  };
  flows: {
    kicker: string;
    title: string;
    description: string;
    exampleBadge: string;
    liveBadge: string;
    interactiveBadge: string;
    pipelineLabel: string;
    pipelineNote: string;
    pipelineAriaLabel: string;
    pipelineNodes: [string, string, string, string, string];
  };
  importFlow: {
    title: string;
    description: string;
    steps: [string, string, string, string];
    dropLabel: string;
    fileName: string;
    fileMeta: string;
    accountLabel: string;
    accountOriginal: string;
    accountRedacted: string;
    scanLabel: string;
    rowsTitle: string;
    rowsNote: string;
    sampleRows: {name: string; category: string; amount: number}[];
    discardStamp: string;
    discardNote: string;
    localBadge: string;
    exampleNote: string;
    loopLabel: string;
  };
  tutorFlow: {
    title: string;
    description: string;
    questionLabel: string;
    question: string;
    thinking: string;
    replyLabel: string;
    replyLines: [string, string];
    conceptRule: string;
    tutorNote: string;
    exampleNote: string;
    loopLabel: string;
  };
  debt: {
    title: string;
    description: string;
    strategyLabel: string;
    strategyOptions: Record<DebtStrategy, {label: string; detail: string}>;
    extraSliderLabel: string;
    chartAriaLabel: string;
    baselineLegend: string;
    planLegend: string;
    interestSavedLabel: string;
    monthsSavedLabel: string;
    monthsUnit: string;
    payoffWithPlanLabel: string;
    baselinePayoffLabel: string;
    baselineInterestLabel: string;
    planInterestLabel: string;
    capWarningTitle: string;
    capWarningBody: string;
    exampleNote: string;
    loopLabel: string;
  };
  envelopesFlow: {
    title: string;
    description: string;
    periodLabel: string;
    rowSpentLabel: string;
    ofLabel: string;
    alerts: {
      ok: string;
      warning_80: string;
      exceeded_100: string;
    };
    envelopeLabels: Record<EnvelopeExampleCategory, string>;
    savingsTitle: string;
    savingsGoalTitle: string;
    savedOfTargetLabel: string;
    remainingLabel: string;
    goalReachedLabel: string;
    goalInProgressLabel: string;
    exampleNote: string;
    loopLabel: string;
  };
  paycheck: {
    title: string;
    description: string;
    cycleLabel: string;
    cycleOptions: Record<PaycheckCycle, {label: string; detail: string}>;
    grossSliderLabel: string;
    ringLabel: string;
    grossPerCycle: string;
    netPerCycle: string;
    deductionsTitle: string;
    socialSecurity: string;
    educationalInsurance: string;
    incomeTax: string;
    totalDeductions: string;
    effectiveRate: string;
    annualTaxableBase: string;
    annualIncomeTax: string;
    annualPaymentsLabel: string;
    thirteenthMonthTitle: string;
    thirteenthMonthGross: string;
    thirteenthMonthNet: string;
    noThirteenthMonth: string;
    exampleNote: string;
    loopLabel: string;
  };
  howItWorks: {
    kicker: string;
    title: string;
    description: string;
    lineLabel: string;
    steps: {number: string; title: string; body: string}[];
  };
  audiences: {
    kicker: string;
    title: string;
    description: string;
    cards: {id: AudienceId; title: string; body: string}[];
  };
  privacy: {
    kicker: string;
    title: string;
    description: string;
    cards: {id: PrivacyId; title: string; body: string}[];
    note: string;
  };
  faq: {
    kicker: string;
    title: string;
    description: string;
    items: {question: string; answer: string}[];
  };
  cta: {
    kicker: string;
    title: string;
    description: string;
    demo: string;
    openApp: string;
    privacy: string;
  };
  footer: {
    tagline: string;
    navLabel: string;
    links: {label: string; href: string}[];
    disclaimer: string;
    backToTop: string;
    sourceNote: string;
  };
}

export const LANDING_COPY: Record<LandingLang, LandingCopy> = {
  en: {
    meta: {
      title: 'FinMentor | Bank-free personal finance that runs on your device',
      description:
        'Privacy-first, bank-free personal finance with exact pay-cycle, budget, and debt math. No bank logins. Local-Only mode. Independent ES | EN.',
    },
    skipLink: 'Skip to main content',
    header: {
      navLabel: 'Landing sections',
      nav: {
        walkthrough: 'Walkthrough',
        howItWorks: 'How it works',
        audiences: "Who it's for",
        privacy: 'Privacy',
        faq: 'FAQ',
      },
      languageLabel: 'Language',
      themeLabel: 'Switch between dark and light theme',
      demo: 'Try demo',
      openApp: 'Open app',
      openAppShort: 'Open',
    },
    hero: {
      eyebrow: 'Private money clarity, bank-free',
      titleLines: ['Your pay.', 'Your plan.', 'Your device.'],
      description:
        'FinMentor turns real pay rhythms, everyday spending, and debt choices into clear, exact next steps. No bank logins. Ever.',
      promptLabel: 'Ask FinMentor anything',
      promptButton: 'Open Tutor',
      promptNote: 'Opens the Tutor workspace in the app. Nothing you type here is sent or saved.',
      placeholders: [
        'How does my semi-monthly paycheck break down?',
        'What if I add $150 to a debt payment?',
        'Where did my grocery budget go this month?',
        'How do I read my own statement file safely?',
      ],
      chipsLabel: 'Jump straight to a flow',
      chips: [
        {id: 'paycheck', label: 'Calculate paycheck'},
        {id: 'debts', label: 'Plan debts'},
        {id: 'import', label: 'Import movements'},
        {id: 'commute', label: 'Hybrid commute'},
      ],
      facts: [
        'Zero bank logins',
        'Local-Only mode',
        'Installable and offline',
        'Independent ES | EN',
        'Tested exact math',
      ],
    },
    walkthrough: {
      kicker: 'Walkthrough',
      title: 'See a month move through FinMentor.',
      description:
        'A silent 20-second loop through the real app: start privately, plan real pay cycles, import safely, compare debt plans, and keep Local-Only on. English captions are available.',
      badge: 'Product loop · 0:20',
      sceneTitle: 'FinMentor product tour in 20 seconds',
      sceneSubtitle:
        'Private by design, from pay cycle to debt payoff, with zero bank logins.',
      progressLabel: 'Walkthrough progress',
      playLabel: 'Play walkthrough',
      pauseLabel: 'Pause walkthrough',
      captionsButtonLabel: 'Captions',
      captionsToggleLabel: 'Toggle captions',
      captionsTrackLabel: 'Español',
      chaptersTranscriptLabel: 'Chapters & transcript',
      chapters: [
        {time: '0:00', label: 'Zero bank logins'},
        {time: '0:03', label: 'Six realistic profiles'},
        {time: '0:06', label: 'Pay cycles and category budgets'},
        {time: '0:09', label: 'Local spreadsheet import'},
        {time: '0:11', label: 'Avalanche vs Snowball'},
        {time: '0:13', label: 'Contextual Tutor'},
        {time: '0:15', label: 'Local-Only privacy'},
        {time: '0:17', label: 'Clear, private finance'},
      ],
      captionsTitle: 'Captions preview',
      captions: [
        {time: '0:00', text: 'Your money. Zero bank logins.'},
        {
          time: '0:03',
          text: 'Start privately on your device with six realistic profiles.',
        },
        {
          time: '0:06',
          text: 'Plan real pay cycles, category budgets, and savings goals.',
        },
        {
          time: '0:13',
          text: 'Contextual Tutor prompts use bi-weekly pay of 26 pays per year, with Local-Only on.',
        },
        {
          time: '0:17',
          text: 'Zero bank logins. ES / EN. Offline PWA. Educational simulations only.',
        },
      ],
      note: 'Muted autoplay starts when the loop scrolls into view and pauses when it leaves. Reduced-motion visitors get the poster until they press play. English captions can be toggled on or off.',
    },
    manifesto: {
      kicker: 'The idea',
      title: 'Money clarity should feel steady, private, and yours.',
      paragraphs: [
        'Most money tools ask for a bank password before showing one useful number. FinMentor starts somewhere quieter: your real pay cycle, your own numbers, and math you can inspect.',
        'Every calculation runs in tested, repeatable code on your device. The Tutor explains ideas in everyday words and never does the arithmetic behind your plan.',
      ],
      pillars: [
        {
          title: 'Control you can inspect',
          body: 'See each deduction, category limit, and payoff curve with the numbers behind it.',
        },
        {
          title: 'Privacy by design',
          body: 'No bank connections and a Local-Only switch that stops online coaching requests before they start.',
        },
        {
          title: 'Numbers you can verify',
          body: 'The same tested math powers the app and the examples on this page.',
        },
      ],
    },
    flows: {
      kicker: 'Live flows',
      title: 'Watch the math, not a marketing reel.',
      description:
        'Each example runs on the same calculation functions as the app. Sample figures are labeled, and they are never presented as predictions.',
      exampleBadge: 'Example numbers',
      liveBadge: 'Live calculation',
      interactiveBadge: 'Interactive example',
      pipelineLabel: 'How a number moves',
      pipelineNote: 'One traceable path from your numbers to a clear decision.',
      pipelineAriaLabel:
        'Data path: your data, exact engine, budget, Tutor, decision',
      pipelineNodes: ['Your data', 'Exact engine', 'Budget', 'Tutor', 'Decision'],
    },
    importFlow: {
      title: 'A statement in. Only clean rows out.',
      description:
        'Drop a sample statement to watch local parsing hide account numbers, sort rows into categories, and discard the original file.',
      steps: ['Local drop', 'Numbers hidden', 'Rows sorted', 'Original discarded'],
      dropLabel: 'Sample statement',
      fileName: 'statement-sample.pdf',
      fileMeta: 'Processed on this device',
      accountLabel: 'Account number',
      accountOriginal: '0048 1922 7710',
      accountRedacted: '•••• •••• ••••',
      scanLabel: 'Scanning locally',
      rowsTitle: 'Categorized rows',
      rowsNote: 'Ready for your ledger',
      sampleRows: [
        {name: 'Supermarket run', category: 'Essentials', amount: 42.5},
        {name: 'Metro and bus pass', category: 'Commute', amount: 24},
        {name: 'Corner coffee', category: 'Fun fund', amount: 6.75},
      ],
      discardStamp: 'Original discarded',
      discardNote: 'The original file is removed after its rows are read.',
      localBadge: 'Stays on this device',
      exampleNote:
        'Example only. These sample rows are illustrative and no file leaves your browser.',
      loopLabel: 'Example loop',
    },
    tutorFlow: {
      title: 'Plain-language answers, not money math.',
      description:
        'Watch a sample question type out, a steady thinking pulse, and a short concept-first reply.',
      questionLabel: 'Sample question',
      question: 'What is an emergency fund?',
      thinking: 'Thinking in plain words',
      replyLabel: 'Sample Tutor reply',
      replyLines: [
        'An emergency fund is a small buffer set aside for surprise costs, like a repair or a medical bill.',
        'It keeps one unexpected expense from turning into new debt. Your exact target belongs in your plan calculations.',
      ],
      conceptRule: 'The Tutor explains concepts. It never calculates money.',
      tutorNote:
        'Paycheck, budget, category limit, and debt figures always come from the exact calculation functions.',
      exampleNote:
        'Example only. This is a fixed sample reply, not live advice.',
      loopLabel: 'Example loop',
    },
    debt: {
      title: 'Two payoff curves, one clear choice.',
      description:
        'Compare minimum payments with an extra monthly amount using the real debt payoff simulator.',
      strategyLabel: 'Payoff order',
      strategyOptions: {
        avalanche: {label: 'Avalanche', detail: 'Highest rate first'},
        snowball: {label: 'Snowball', detail: 'Smallest balance first'},
      },
      extraSliderLabel: 'Extra monthly payment',
      chartAriaLabel:
        'Balance over time comparing minimum payments with the extra payment plan',
      baselineLegend: 'Minimum payments only',
      planLegend: 'With extra payment',
      interestSavedLabel: 'Interest saved',
      monthsSavedLabel: 'Months saved',
      monthsUnit: 'months',
      payoffWithPlanLabel: 'Plan payoff',
      baselinePayoffLabel: 'Baseline payoff',
      baselineInterestLabel: 'Baseline interest',
      planInterestLabel: 'Plan interest',
      capWarningTitle: 'Payoff not completed within the 360-month limit',
      capWarningBody:
        'This example still leaves {balance} unpaid when the 360-month calculation limit is reached. The timeline is not a full payoff.',
      exampleNote:
        'Example only. Uses the app debt simulator with sample balances and rates. Your real terms decide the outcome.',
      loopLabel: 'Example loop',
    },
    envelopesFlow: {
      title: 'Category budgets that warn you early.',
      description:
        'Watch category budgets fill from real sample transactions and a savings goal move toward its target.',
      periodLabel: 'Sample month',
      rowSpentLabel: 'Spent',
      ofLabel: 'of',
      alerts: {
        ok: 'On track',
        warning_80: 'Near limit',
        exceeded_100: 'Over limit',
      },
      envelopeLabels: {
        essentials_grocery: 'Groceries',
        commute_essential: 'Commute',
        fun_fund: 'Fun fund',
      },
      savingsTitle: 'Savings goal',
      savingsGoalTitle: 'Emergency fund',
      savedOfTargetLabel: 'Saved of target',
      remainingLabel: 'Remaining',
      goalReachedLabel: 'Goal reached',
      goalInProgressLabel: 'In progress',
      exampleNote:
        'Example only. Category budget alerts and goal progress come from the same functions used in the app.',
      loopLabel: 'Example loop',
    },
    paycheck: {
      title: 'From gross pay to take-home',
      description:
        'Move the example pay or switch pay rhythms and watch every deduction recalculate with the real payroll engine.',
      cycleLabel: 'Pay rhythm',
      cycleOptions: {
        semi_monthly: {label: 'Semi-monthly', detail: '13 payments with 13th month'},
        monthly: {label: 'Monthly', detail: '12 payments'},
      },
      grossSliderLabel: 'Example gross pay per month',
      ringLabel: 'Take-home share',
      grossPerCycle: 'Gross per paycheck',
      netPerCycle: 'Take-home per paycheck',
      deductionsTitle: 'Paycheck breakdown',
      socialSecurity: 'Social Security',
      educationalInsurance: 'Educational Insurance',
      incomeTax: 'Income tax',
      totalDeductions: 'Total deductions',
      effectiveRate: 'Effective deduction rate',
      annualTaxableBase: 'Annual taxable base',
      annualIncomeTax: 'Annual income tax',
      annualPaymentsLabel: 'Annual payments',
      thirteenthMonthTitle: '13th-month installment',
      thirteenthMonthGross: 'Gross per installment',
      thirteenthMonthNet: 'Net per installment',
      noThirteenthMonth: 'This 12-payment example has no 13th-month installment.',
      exampleNote:
        'Example only. Panama salaried reference rates, editable in the app. Your own payslip and tax situation decide the real figures.',
      loopLabel: 'Example loop',
    },
    howItWorks: {
      kicker: 'How it works',
      title: 'Add. Understand. Act.',
      description:
        'Three steady steps in one clear column, built to read comfortably at any width.',
      lineLabel: 'Progress through the three steps',
      steps: [
        {
          number: '01',
          title: 'Add',
          body: 'Choose a realistic sample profile or enter your own pay rhythm. Import a statement file locally when you want your own numbers in the mix.',
        },
        {
          number: '02',
          title: 'Understand',
          body: 'See paycheck deductions, category budgets, savings goals, and debt payoff curves with plain labels and exact figures.',
        },
        {
          number: '03',
          title: 'Act',
          body: 'Adjust a category limit, compare a debt plan, or ask the Tutor for plain words. You decide what changes.',
        },
      ],
    },
    audiences: {
      kicker: "Who it's for",
      title: 'Built for real pay rhythms.',
      description:
        'Six everyday situations, one clear workspace. Start from a sample profile or build your own.',
      cards: [
        {
          id: 'salaried',
          title: 'Salaried earners',
          body: 'Semi-monthly, bi-weekly, or monthly pay. See every deduction and the 13th or 14th payment without guessing.',
        },
        {
          id: 'freelancers',
          title: 'Freelancers and gig workers',
          body: 'Separate platform fees, fuel, business costs, and tax reserves from what you actually keep.',
        },
        {
          id: 'families',
          title: 'Families and households',
          body: 'Keep essentials, groceries, and shared savings goals in view without handing over a bank login.',
        },
        {
          id: 'students',
          title: 'Students',
          body: 'Learn what a deduction, a category limit, and an interest rate mean with plain guides you can revisit offline.',
        },
        {
          id: 'retirees',
          title: 'Retirees and older adults',
          body: 'Read fixed income, health costs, and low-risk next steps in a simpler, jargon-free workspace.',
        },
        {
          id: 'fresh_start',
          title: 'Fresh starts',
          body: 'Begin from zero income or a blank workspace and build one steady step at a time.',
        },
      ],
    },
    privacy: {
      kicker: 'Privacy and trust',
      title: 'Promises small enough to verify.',
      description:
        'No bank connections, no invented seals, no data sales. These are the safeguards built into the app.',
      cards: [
        {
          id: 'bank_free',
          title: 'Zero bank logins',
          body: 'FinMentor never asks for bank credentials and has no account-linking flow. You stay in control of every number you enter.',
        },
        {
          id: 'local_only',
          title: 'Local-Only mode',
          body: 'Turn it on to block online coaching requests before any network call is made. Local guides and calculations keep working.',
        },
        {
          id: 'statements',
          title: 'Statements leave no copy',
          body: 'Account and card numbers are hidden during import, and the original statement file is discarded once its rows are read.',
        },
        {
          id: 'device_first',
          title: 'Device-first records',
          body: 'Your workspace, snapshots, notes, and media live in this browser on this device. Backups are files you choose to export.',
        },
      ],
      note: 'FinMentor is an educational tool, not a bank, lender, or regulated adviser. There are no fabricated certifications, bank logos, or testimonials on this page.',
    },
    faq: {
      kicker: 'FAQ',
      title: 'Clear answers before you start.',
      description:
        'Straight facts about privacy, local data, the Tutor, and what FinMentor is for.',
      items: [
        {
          question: 'Does FinMentor connect to my bank?',
          answer:
            'No. There is no bank login, account linking, or credential request. You enter numbers yourself or import your own statement file locally.',
        },
        {
          question: 'Is the math on this page live or illustrative?',
          answer:
            'The Paycheck example runs the same payroll functions used in the app. Its sample inputs are labeled as examples, and unit tests pin the results.',
        },
        {
          question: 'Does the Tutor calculate my money?',
          answer:
            'No. Budgets, payroll, and debt comparisons come from exact calculation functions. The Tutor explains ideas in plain language and does not perform the arithmetic behind your plan.',
        },
        {
          question: 'What happens to a statement file I import?',
          answer:
            'It is read locally in your browser, account and card numbers are hidden, and the original file is discarded after its rows are parsed.',
        },
        {
          question: 'Can I use FinMentor offline?',
          answer:
            'Yes. FinMentor installs as an app and keeps its core workspace available offline once loaded. Online coaching can be blocked entirely with Local-Only mode.',
        },
        {
          question: 'Is FinMentor giving me financial advice?',
          answer:
            'No. Educational simulations only. Not regulated financial, tax, or investment advice.',
        },
      ],
    },
    cta: {
      kicker: 'Start quietly',
      title: 'Start with one clear number.',
      description:
        'Open the workspace, try a sample profile, or read the privacy screen first. No signup and no bank login.',
      demo: 'Try a sample profile',
      openApp: 'Open FinMentor',
      privacy: 'Open privacy workspace',
    },
    footer: {
      tagline: 'Bank-free personal finance that runs on your device.',
      navLabel: 'Footer links',
      links: [
        {label: 'Open app', href: '/'},
        {label: 'Tutor workspace', href: '/tutor'},
        {label: 'Privacy workspace', href: '/privacy'},
        {label: 'About FinMentor', href: '/about'},
      ],
      disclaimer: LANDING_ENGLISH_DISCLAIMER,
      backToTop: 'Back to top',
      sourceNote: 'Built as an educational tool for clearer everyday money decisions.',
    },
  },
  es: {
    meta: {
      title: 'FinMentor | Finanzas personales sin bancos que corren en tu equipo',
      description:
        'Finanzas personales privadas y sin bancos con matemática exacta de nómina, presupuesto y deudas. Sin accesos bancarios. Modo Solo local. ES | EN independiente.',
    },
    skipLink: 'Ir al contenido principal',
    header: {
      navLabel: 'Secciones de la portada',
      nav: {
        walkthrough: 'Recorrido',
        howItWorks: 'Cómo funciona',
        audiences: 'Para quién es',
        privacy: 'Privacidad',
        faq: 'Preguntas',
      },
      languageLabel: 'Idioma',
      themeLabel: 'Cambiar entre tema oscuro y claro',
      demo: 'Probar demo',
      openApp: 'Abrir app',
      openAppShort: 'Abrir',
    },
    hero: {
      eyebrow: 'Claridad financiera privada, sin bancos',
      titleLines: ['Tu pago.', 'Tu plan.', 'Tu equipo.'],
      description:
        'FinMentor convierte tu ritmo real de pago, tus gastos diarios y tus decisiones de deuda en pasos claros y exactos. Sin accesos bancarios. Nunca.',
      promptLabel: 'Pregúntale lo que quieras a FinMentor',
      promptButton: 'Abrir Tutor',
      promptNote: 'Abre el espacio Tutor en la app. Nada de lo que escribas aquí se envía ni se guarda.',
      placeholders: [
        '¿Cómo se desglosa mi quincena?',
        '¿Qué pasa si sumo $150 al pago de una deuda?',
        '¿En qué se fue mi presupuesto de comida este mes?',
        '¿Cómo leo mi archivo de estado de cuenta con seguridad?',
      ],
      chipsLabel: 'Ve directo a un flujo',
      chips: [
        {id: 'paycheck', label: 'Calcular quincena'},
        {id: 'debts', label: 'Plan de deudas'},
        {id: 'import', label: 'Importar movimientos'},
        {id: 'commute', label: 'Transporte híbrido'},
      ],
      facts: [
        'Cero accesos bancarios',
        'Modo Solo local',
        'Instalable y sin conexión',
        'ES | EN independiente',
        'Matemática exacta probada',
      ],
    },
    walkthrough: {
      kicker: 'Recorrido',
      title: 'Mira cómo se mueve un mes en FinMentor.',
      description:
        'Un recorrido silencioso de 20 segundos por la app real: empieza en privado, planifica ciclos de pago reales, importa con seguridad, compara planes de deuda y mantén activo Solo local. Incluye subtítulos en español.',
      badge: 'Recorrido del producto · 0:20',
      sceneTitle: 'Recorrido del producto FinMentor en 20 segundos',
      sceneSubtitle:
        'Privado por diseño, del ciclo de pago a la libertad de deuda, sin accesos bancarios.',
      progressLabel: 'Progreso del recorrido',
      playLabel: 'Reproducir recorrido',
      pauseLabel: 'Pausar recorrido',
      captionsButtonLabel: 'Subtítulos',
      captionsToggleLabel: 'Activar o desactivar subtítulos',
      captionsTrackLabel: 'Español',
      chaptersTranscriptLabel: 'Capítulos y transcripción',
      chapters: [
        {time: '0:00', label: 'Cero accesos bancarios'},
        {time: '0:03', label: 'Seis perfiles realistas'},
        {time: '0:06', label: 'Ciclos de pago y presupuestos por categoría'},
        {time: '0:09', label: 'Importación local de hojas'},
        {time: '0:11', label: 'Avalancha vs. Bola de nieve'},
        {time: '0:13', label: 'Tutor contextual'},
        {time: '0:15', label: 'Privacidad Solo local'},
        {time: '0:17', label: 'Finanzas claras y privadas'},
      ],
      captionsTitle: 'Vista previa de subtítulos',
      captions: [
        {time: '0:00', text: 'Tu dinero. Cero accesos bancarios.'},
        {
          time: '0:03',
          text: 'Empieza en privado en tu dispositivo con seis perfiles realistas.',
        },
        {
          time: '0:06',
          text: 'Planifica ciclos de pago reales, presupuestos por categoría y metas de ahorro.',
        },
        {
          time: '0:13',
          text: 'El Tutor contextual usa pago bisemanal de 26 pagos al año, con Solo local activo.',
        },
        {
          time: '0:17',
          text: 'Cero accesos bancarios. ES / EN. PWA sin conexión. Simulaciones educativas solamente.',
        },
      ],
      note: 'El recorrido silencioso se reproduce al entrar en pantalla y se pausa al salir. Con movimiento reducido verás el póster hasta pulsar reproducir. Los subtítulos en español se activan o desactivan con el botón.',
    },
    manifesto: {
      kicker: 'La idea',
      title: 'La claridad con el dinero debe sentirse sencilla, privada y tuya.',
      paragraphs: [
        'Casi todas las herramientas piden la contraseña del banco antes de mostrar un solo número útil. FinMentor empieza en un lugar más sencillo: tu ciclo real de pago, tus propios números y matemática que puedes revisar.',
        'Cada cálculo corre con código probado y repetible en tu equipo. El Tutor explica las ideas con palabras cotidianas y nunca hace la aritmética detrás de tu plan.',
      ],
      pillars: [
        {
          title: 'Control que puedes revisar',
          body: 'Mira cada descuento, límite por categoría y curva de pago con los números que hay detrás.',
        },
        {
          title: 'Privacidad por diseño',
          body: 'Sin conexiones bancarias y con un interruptor Solo local que detiene las consultas en línea antes de empezar.',
        },
        {
          title: 'Números que puedes verificar',
          body: 'La misma matemática probada impulsa la app y los ejemplos de esta página.',
        },
      ],
    },
    flows: {
      kicker: 'Flujos en vivo',
      title: 'Mira la matemática, no un video de marketing.',
      description:
        'Cada ejemplo usa las mismas funciones de cálculo que la app. Las cifras de muestra están señaladas y nunca se presentan como predicciones.',
      exampleBadge: 'Cifras de ejemplo',
      liveBadge: 'Cálculo en vivo',
      interactiveBadge: 'Ejemplo interactivo',
      pipelineLabel: 'Cómo se mueve un número',
      pipelineNote: 'Un camino trazable desde tus números hasta una decisión clara.',
      pipelineAriaLabel:
        'Ruta de datos: tus datos, motor exacto, presupuesto, Tutor, decisión',
      pipelineNodes: ['Tus datos', 'Motor exacto', 'Presupuesto', 'Tutor', 'Decisión'],
    },
    importFlow: {
      title: 'Entra un estado de cuenta. Salen solo filas limpias.',
      description:
        'Suelta un estado de cuenta de ejemplo para ver cómo el análisis local oculta los números de cuenta, ordena las filas por categoría y descarta el archivo original.',
      steps: ['Carga local', 'Números ocultos', 'Filas ordenadas', 'Original descartado'],
      dropLabel: 'Estado de cuenta de ejemplo',
      fileName: 'estado-de-cuenta-ejemplo.pdf',
      fileMeta: 'Procesado en este equipo',
      accountLabel: 'Número de cuenta',
      accountOriginal: '0048 1922 7710',
      accountRedacted: '•••• •••• ••••',
      scanLabel: 'Análisis local',
      rowsTitle: 'Filas clasificadas',
      rowsNote: 'Listas para tu registro',
      sampleRows: [
        {name: 'Compra del supermercado', category: 'Esenciales', amount: 42.5},
        {name: 'Metro y pase de bus', category: 'Transporte', amount: 24},
        {name: 'Café de la esquina', category: 'Ocio', amount: 6.75},
      ],
      discardStamp: 'Original descartado',
      discardNote: 'El archivo original se elimina después de leer sus filas.',
      localBadge: 'Se queda en este equipo',
      exampleNote:
        'Solo ejemplo. Estas filas de muestra son ilustrativas y ningún archivo sale de tu navegador.',
      loopLabel: 'Bucle de ejemplo',
    },
    tutorFlow: {
      title: 'Respuestas en palabras claras, no cuentas de dinero.',
      description:
        'Mira cómo se escribe una pregunta de ejemplo, una pausa sencilla para pensar y una respuesta breve centrada en el concepto.',
      questionLabel: 'Pregunta de ejemplo',
      question: '¿Qué es un fondo de emergencia?',
      thinking: 'Pensando en palabras claras',
      replyLabel: 'Respuesta de ejemplo del Tutor',
      replyLines: [
        'Un fondo de emergencia es un pequeño colchón guardado para gastos imprevistos, como una reparación o una cuenta médica.',
        'Evita que un gasto inesperado se convierta en deuda nueva. Tu meta exacta vive en los cálculos de tu plan.',
      ],
      conceptRule: 'El Tutor explica conceptos. Nunca calcula dinero.',
      tutorNote:
        'Las cifras de nómina, presupuesto, límite por categoría y deuda siempre salen de las funciones exactas de cálculo.',
      exampleNote:
        'Solo ejemplo. Esta es una respuesta fija de muestra, no asesoría en vivo.',
      loopLabel: 'Bucle de ejemplo',
    },
    debt: {
      title: 'Dos curvas de pago, una decisión clara.',
      description:
        'Compara pagos mínimos con un monto extra al mes usando el simulador real de pago de deudas.',
      strategyLabel: 'Orden de pago',
      strategyOptions: {
        avalanche: {label: 'Avalancha', detail: 'Tasa más alta primero'},
        snowball: {label: 'Bola de nieve', detail: 'Saldo más pequeño primero'},
      },
      extraSliderLabel: 'Pago extra mensual',
      chartAriaLabel:
        'Saldo a lo largo del tiempo comparando pagos mínimos con el plan de pago extra',
      baselineLegend: 'Solo pagos mínimos',
      planLegend: 'Con pago extra',
      interestSavedLabel: 'Interés ahorrado',
      monthsSavedLabel: 'Meses ahorrados',
      monthsUnit: 'meses',
      payoffWithPlanLabel: 'Pago con plan',
      baselinePayoffLabel: 'Pago base',
      baselineInterestLabel: 'Interés base',
      planInterestLabel: 'Interés del plan',
      capWarningTitle: 'Pago no completado dentro del límite de 360 meses',
      capWarningBody:
        'Este ejemplo aún deja {balance} sin pagar al llegar al límite de cálculo de 360 meses. La línea de tiempo no es un pago completo.',
      exampleNote:
        'Solo ejemplo. Usa el simulador de deudas de la app con saldos y tasas de muestra. Tus condiciones reales definen el resultado.',
      loopLabel: 'Bucle de ejemplo',
    },
    envelopesFlow: {
      title: 'Presupuestos por categoría que te avisan a tiempo.',
      description:
        'Mira cómo avanzan los presupuestos por categoría con transacciones reales de ejemplo y cómo una meta de ahorro se acerca a su objetivo.',
      periodLabel: 'Mes de ejemplo',
      rowSpentLabel: 'Gastado',
      ofLabel: 'de',
      alerts: {
        ok: 'Al día',
        warning_80: 'Cerca del límite',
        exceeded_100: 'Sobre el límite',
      },
      envelopeLabels: {
        essentials_grocery: 'Mercado',
        commute_essential: 'Transporte',
        fun_fund: 'Ocio',
      },
      savingsTitle: 'Meta de ahorro',
      savingsGoalTitle: 'Fondo de emergencia',
      savedOfTargetLabel: 'Ahorrado de la meta',
      remainingLabel: 'Falta',
      goalReachedLabel: 'Meta alcanzada',
      goalInProgressLabel: 'En progreso',
      exampleNote:
        'Solo ejemplo. Las alertas de presupuestos por categoría y el avance de la meta salen de las mismas funciones de la app.',
      loopLabel: 'Bucle de ejemplo',
    },
    paycheck: {
      title: 'Del salario bruto al neto',
      description:
        'Mueve el pago de ejemplo o cambia el ritmo de pago y mira cómo se recalcula cada descuento con el motor real de nómina.',
      cycleLabel: 'Ritmo de pago',
      cycleOptions: {
        semi_monthly: {label: 'Quincenal', detail: '13 pagas con décimo'},
        monthly: {label: 'Mensual', detail: '12 pagas'},
      },
      grossSliderLabel: 'Salario bruto mensual de ejemplo',
      ringLabel: 'Porción neta',
      grossPerCycle: 'Bruto por pago',
      netPerCycle: 'Neto por pago',
      deductionsTitle: 'Desglose del pago',
      socialSecurity: 'Seguro Social (CSS)',
      educationalInsurance: 'Seguro Educativo',
      incomeTax: 'Impuesto sobre la renta (ISR)',
      totalDeductions: 'Descuentos totales',
      effectiveRate: 'Tasa efectiva de descuento',
      annualTaxableBase: 'Base gravable anual',
      annualIncomeTax: 'Impuesto anual sobre la renta',
      annualPaymentsLabel: 'Pagos al año',
      thirteenthMonthTitle: 'Partida del décimo tercer mes',
      thirteenthMonthGross: 'Bruto por partida',
      thirteenthMonthNet: 'Neto por partida',
      noThirteenthMonth: 'Este ejemplo de 12 pagas no incluye partida de décimo tercer mes.',
      exampleNote:
        'Solo ejemplo. Tasas referenciales para asalariados en Panamá, editables en la app. Tu propio talonario y situación fiscal definen las cifras reales.',
      loopLabel: 'Bucle de ejemplo',
    },
    howItWorks: {
      kicker: 'Cómo funciona',
      title: 'Agrega. Entiende. Actúa.',
      description:
        'Tres pasos sencillos en una sola columna clara, pensada para leerse cómodamente en cualquier ancho.',
      lineLabel: 'Avance por los tres pasos',
      steps: [
        {
          number: '01',
          title: 'Agrega',
          body: 'Elige un perfil de ejemplo realista o ingresa tu propio ritmo de pago. Importa un archivo de estado de cuenta localmente cuando quieras sumar tus cifras.',
        },
        {
          number: '02',
          title: 'Entiende',
          body: 'Mira descuentos de nómina, presupuestos por categoría, metas de ahorro y curvas de pago de deuda con etiquetas claras y cifras exactas.',
        },
        {
          number: '03',
          title: 'Actúa',
          body: 'Ajusta un límite por categoría, compara un plan de deuda o pide al Tutor palabras sencillas. Tú decides qué cambia.',
        },
      ],
    },
    audiences: {
      kicker: 'Para quién es',
      title: 'Hecho para ritmos reales de pago.',
      description:
        'Seis situaciones cotidianas, un solo espacio sencillo. Empieza con un perfil de ejemplo o crea el tuyo.',
      cards: [
        {
          id: 'salaried',
          title: 'Asalariados',
          body: 'Pago quincenal, bisemanal o mensual. Mira cada descuento y la paga 13 o 14 sin adivinar.',
        },
        {
          id: 'freelancers',
          title: 'Independientes y trabajadores por encargo',
          body: 'Separa comisiones de plataforma, combustible, costos del negocio y reserva de impuestos de lo que de verdad te queda.',
        },
        {
          id: 'families',
          title: 'Familias y hogares',
          body: 'Mantén a la vista lo esencial, el mercado y las metas compartidas sin entregar una clave bancaria.',
        },
        {
          id: 'students',
          title: 'Estudiantes',
          body: 'Aprende qué significan un descuento, un límite por categoría y una tasa de interés con guías sencillas que puedes repasar sin conexión.',
        },
        {
          id: 'retirees',
          title: 'Jubilados y adultos mayores',
          body: 'Lee ingresos fijos, gastos de salud y próximos pasos de bajo riesgo en un espacio más sencillo y sin jerga.',
        },
        {
          id: 'fresh_start',
          title: 'Nuevos comienzos',
          body: 'Empieza desde cero ingresos o un espacio en blanco y construye un paso firme a la vez.',
        },
      ],
    },
    privacy: {
      kicker: 'Privacidad y confianza',
      title: 'Promesas pequeñas que puedes verificar.',
      description:
        'Sin conexiones bancarias, sin sellos inventados y sin venta de datos. Estas son las protecciones construidas en la app.',
      cards: [
        {
          id: 'bank_free',
          title: 'Cero accesos bancarios',
          body: 'FinMentor nunca pide credenciales bancarias y no tiene flujo para vincular cuentas. Tú controlas cada número que ingresas.',
        },
        {
          id: 'local_only',
          title: 'Modo Solo local',
          body: 'Actívalo para bloquear consultas en línea antes de cualquier llamada de red. Las guías locales y los cálculos siguen funcionando.',
        },
        {
          id: 'statements',
          title: 'Los estados no dejan copia',
          body: 'Los números de cuenta y tarjeta se ocultan al importar, y el archivo original se descarta apenas se leen sus filas.',
        },
        {
          id: 'device_first',
          title: 'Registros primero en tu equipo',
          body: 'Tu espacio, copias, notas y archivos viven en este navegador y en este equipo. Las copias de seguridad son archivos que tú decides exportar.',
        },
      ],
      note: 'FinMentor es una herramienta educativa, no un banco, prestamista ni asesor regulado. En esta página no hay certificaciones inventadas, logos de bancos ni testimonios.',
    },
    faq: {
      kicker: 'Preguntas',
      title: 'Respuestas claras antes de empezar.',
      description:
        'Datos directos sobre privacidad, datos locales, el Tutor y para qué sirve FinMentor.',
      items: [
        {
          question: '¿FinMentor se conecta con mi banco?',
          answer:
            'No. No hay acceso bancario, vinculación de cuentas ni solicitud de credenciales. Ingresas tus números o importas tu archivo de estado de cuenta localmente.',
        },
        {
          question: '¿La matemática de esta página es en vivo o ilustrativa?',
          answer:
            'El ejemplo de nómina usa las mismas funciones de nómina de la app. Sus datos de muestra están señalados como ejemplos y las pruebas automáticas fijan los resultados.',
        },
        {
          question: '¿El Tutor calcula mi dinero?',
          answer:
            'No. Los presupuestos, la nómina y las comparaciones de deuda salen de funciones de cálculo exactas. El Tutor explica ideas en lenguaje sencillo y no hace la aritmética detrás de tu plan.',
        },
        {
          question: '¿Qué pasa con el archivo de estado de cuenta que importo?',
          answer:
            'Se lee localmente en tu navegador, los números de cuenta y tarjeta se ocultan, y el archivo original se descarta cuando sus filas se procesan.',
        },
        {
          question: '¿Puedo usar FinMentor sin conexión?',
          answer:
            'Sí. FinMentor se instala como app y mantiene su espacio principal disponible sin conexión una vez cargado. Las consultas en línea se pueden bloquear por completo con el modo Solo local.',
        },
        {
          question: '¿FinMentor me da asesoría financiera?',
          answer:
            'No. Simulaciones educativas únicamente. No es asesoría financiera, fiscal ni de inversión regulada.',
        },
      ],
    },
    cta: {
      kicker: 'Empieza paso a paso',
      title: 'Empieza con un número claro.',
      description:
        'Abre el espacio, prueba un perfil de ejemplo o lee primero la pantalla de privacidad. Sin registro y sin acceso bancario.',
      demo: 'Probar un perfil de ejemplo',
      openApp: 'Abrir FinMentor',
      privacy: 'Abrir espacio de privacidad',
    },
    footer: {
      tagline: 'Finanzas personales sin bancos que corren en tu equipo.',
      navLabel: 'Enlaces del pie',
      links: [
        {label: 'Abrir app', href: '/'},
        {label: 'Espacio Tutor', href: '/tutor'},
        {label: 'Espacio de privacidad', href: '/privacy'},
        {label: 'Acerca de FinMentor', href: '/about'},
      ],
      disclaimer:
        'Simulaciones educativas únicamente. No es asesoría financiera, fiscal ni de inversión regulada.',
      backToTop: 'Volver arriba',
      sourceNote: 'Hecho como herramienta educativa para decisiones diarias de dinero más claras.',
    },
  },
};
