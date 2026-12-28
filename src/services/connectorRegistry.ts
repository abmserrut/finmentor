import type {ChallengeItem, ConnectorItem, LocalizedText} from '../types/finance';

export const CONNECTOR_REGISTRY: ConnectorItem[] = [
  {
    id: 'conn_smv_pa',
    name: {
      es: 'SMV Panamá: Educación al Inversionista',
      en: 'SMV Panama: Investor Education',
    },
    providerType: 'regulator',
    regions: ['es-PA', 'es-419'],
    title: {
      es: 'Verificar entidades reguladas y evitar estafas',
      en: 'Verify regulated brokers & avoid scams',
    },
    summary: {
      es: 'Directorio oficial de la Superintendencia del Mercado de Valores de Panamá para validar licencias antes de invertir.',
      en: 'Official registry from Panama’s securities regulator to verify licensed institutions before investing.',
    },
    durationLabel: {es: '3 min', en: '3 min'},
    freeForever: true,
    url: 'https://www.supervalores.gob.pa',
    verifiedNote: {
      es: 'Portal público oficial · Sin comisiones ni afiliados',
      en: 'Official public registry · Zero commissions',
    },
  },
  {
    id: 'conn_inadeh_pa',
    name: {
      es: 'INADEH y Mitradel Panamá: Formación gratuita',
      en: 'INADEH & Mitradel Panama: Free training',
    },
    providerType: 'launchpad_jobs',
    regions: ['es-PA', 'es-419'],
    title: {
      es: 'Cursos técnicos gratuitos y bolsa de empleo',
      en: 'Free vocational training & job board',
    },
    summary: {
      es: 'Programas presenciales y virtuales sin costo en logística, idiomas, electricidad y herramientas digitales para generar tu primer ingreso.',
      en: 'Zero-cost in-person and online courses in logistics, languages, and digital skills to spark your first income.',
    },
    durationLabel: {es: 'A tu ritmo', en: 'Self-paced'},
    freeForever: true,
    url: 'https://www.inadeh.edu.pa',
    verifiedNote: {
      es: 'Ideal si buscas empleo · Formación pública gratuita',
      en: 'Great for job seekers · Free public upskilling',
    },
  },
  {
    id: 'conn_coursera_ngo',
    name: {
      es: 'Khan Academy: Finanzas personales',
      en: 'Khan Academy: Personal finance',
    },
    providerType: 'micro_course',
    regions: ['es-PA', 'es-419', 'en-US', 'es-ES', 'en-EU'],
    title: {
      es: 'Intereses, tarjetas, hipotecas e impuestos explicados simple',
      en: 'Interest, credit cards, mortgages & taxes in plain language',
    },
    summary: {
      es: 'Lecciones visuales gratuitas de 4 minutos sin pagos ocultos ni venta de productos bancarios.',
      en: 'Free 4-minute visual lessons without paywalls or bank product upsells.',
    },
    durationLabel: {es: '4 min por lección', en: '4 min per lesson'},
    freeForever: true,
    url: 'https://es.khanacademy.org/college-careers-more/personal-finance',
    verifiedNote: {
      es: 'Organización educativa sin fines de lucro · Gratuita',
      en: 'Open educational nonprofit · 100% free',
    },
  },
  {
    id: 'conn_sec_finra',
    name: {
      es: 'Investor.gov y FINRA BrokerCheck (EE.UU.)',
      en: 'Investor.gov (SEC) & FINRA BrokerCheck',
    },
    providerType: 'regulator',
    regions: ['en-US'],
    title: {
      es: 'Verificador oficial de asesores y calculadora de comisiones',
      en: 'Official advisor background check & fee analyzer',
    },
    summary: {
      es: 'Confirma si un asesor está registrado, detecta fondos con comisiones elevadas y consulta alertas oficiales contra fraudes en Estados Unidos.',
      en: 'Confirm advisor registrations, spot high-fee fund traps, and read official US investor fraud alerts.',
    },
    durationLabel: {es: '2 min', en: '2 min'},
    freeForever: true,
    url: 'https://www.investor.gov',
    verifiedNote: {
      es: 'Portal oficial del gobierno de EE.UU.',
      en: 'Official US government resource',
    },
  },
  {
    id: 'conn_cnmv_es',
    name: {
      es: 'Finanzas para Todos (CNMV y Banco de España)',
      en: 'Finanzas para Todos (CNMV & Bank of Spain)',
    },
    providerType: 'ngo_literacy',
    regions: ['es-ES', 'en-EU'],
    title: {
      es: 'Guías oficiales de educación financiera y alerta de fraudes',
      en: 'Official financial literacy guides & scam alerts',
    },
    summary: {
      es: 'Guías claras sobre Letras del Tesoro, hipotecas, ahorro familiar y lista de entidades no autorizadas.',
      en: 'Clear guides on Spanish Treasury Bills, mortgages, household saving, and unauthorized firms.',
    },
    durationLabel: {es: '5 min', en: '5 min'},
    freeForever: true,
    url: 'https://www.finanzasparatodos.es',
    verifiedNote: {
      es: 'Iniciativa pública oficial · España y Europa',
      en: 'Official public initiative · Spain & EU',
    },
  },
  {
    id: 'conn_sepe_eu',
    name: {
      es: 'SEPE Digitalízate y cursos gratuitos europeos',
      en: 'SEPE Digitalízate & EU free skills portal',
    },
    providerType: 'launchpad_jobs',
    regions: ['es-ES', 'en-EU', 'en-US'],
    title: {
      es: 'Certificaciones digitales gratuitas para quienes buscan trabajo',
      en: 'Free digital & career certificates for job seekers',
    },
    summary: {
      es: 'Rutas prácticas sin costo en soporte técnico, hojas de cálculo y oficios con alta demanda.',
      en: 'Zero-cost practical tracks in IT support, spreadsheets, and in-demand trades.',
    },
    durationLabel: {es: 'Flexible', en: 'Flexible'},
    freeForever: true,
    url: 'https://www.sepe.es',
    verifiedNote: {
      es: 'Formación para empleo · Sin cuotas ni créditos',
      en: 'Career resource · Zero upfront fees',
    },
  },
  {
    id: 'conn_coop_supporter',
    name: {
      es: 'Fondo Comunitario de Educación Financiera (Cooperativas)',
      en: 'Community Financial Literacy Fund (Credit Unions)',
    },
    providerType: 'supporter',
    regions: ['es-PA', 'es-419', 'en-US', 'es-ES', 'en-EU'],
    title: {
      es: 'Apoyo comunitario transparente (sin anuncios ni rastreo)',
      en: 'Transparent community supporter (no ads or tracking)',
    },
    summary: {
      es: 'Cooperativas locales y universidades apoyan el acceso gratuito para escuelas y familias sin recibir jamás datos personales.',
      en: 'Local credit unions and universities help fund free access for schools and families. No personal data is ever shared or sold.',
    },
    durationLabel: {es: 'Transparencia', en: 'Transparency'},
    freeForever: true,
    url: '#about',
    verifiedNote: {
      es: 'Sin rastreo · Sin venta de datos',
      en: 'No tracking · No data selling',
    },
  },
];

export const CHALLENGES_CATALOG: ChallengeItem[] = [
  {
    id: 'chal_ant_15',
    title: {
      es: 'Rescate de gastos hormiga (15 días)',
      en: '15-day micro-leak rescue',
    },
    description: {
      es: 'Detecta 3 compras pequeñas repetitivas y muévelas a tu primer colchón de emergencia sin quitar tus salidas.',
      en: 'Spot 3 small repeat impulse buys and redirect them into your starter buffer without cutting fun.',
    },
    durationDays: 15,
    estimatedImpactMonthly: 65,
    actionTab: 'ledger',
    steps: [
      {
        text: {
          es: 'Revisa tus últimos 15 días en Movimientos y ubica 3 compras pequeñas repetidas.',
          en: 'Review your last 15 days in Activity and spot 3 small repeated purchases.',
        },
      },
      {
        text: {
          es: 'Decide cuáles 3 compras puedes pausar o reducir este mes.',
          en: 'Decide which 3 purchases you can pause or reduce this month.',
        },
      },
      {
        text: {
          es: 'Mueve esa cantidad a tu colchón de emergencia en Mi plan.',
          en: 'Move that amount into your starter cushion in My plan.',
        },
      },
    ],
    stepsTotal: 3,
    stepsDone: 0,
  },
  {
    id: 'chal_stream_rotate',
    title: {
      es: 'Rotación inteligente de streaming',
      en: 'Smart streaming rotation',
    },
    description: {
      es: 'Deja 1 o 2 plataformas activas este mes, disfruta lo que ves de verdad y pausa las que no usas.',
      en: 'Keep 1 to 2 streaming apps active this month, watch what you love, and pause the idle ones.',
    },
    durationDays: 30,
    estimatedImpactMonthly: 32,
    actionTab: 'ledger',
    steps: [
      {
        text: {
          es: 'Revisa tus suscripciones activas y su próxima fecha de cobro en Movimientos.',
          en: 'Review your active subscriptions and next billing dates in Activity.',
        },
      },
      {
        text: {
          es: 'Pausa al menos una plataforma que casi no usas este mes.',
          en: 'Pause at least one streaming service you rarely use this month.',
        },
      },
    ],
    stepsTotal: 2,
    stepsDone: 0,
  },
  {
    id: 'chal_biz_split',
    title: {
      es: 'Separar negocio e impuestos',
      en: 'Separate business & tax reserve',
    },
    description: {
      es: 'Aparta el 15% de tus ingresos independientes o de conducción en una reserva dedicada a impuestos y mantenimiento.',
      en: 'Set aside 15% of freelance or driving income into a dedicated reserve for taxes and upkeep.',
    },
    durationDays: 14,
    estimatedImpactMonthly: 120,
    actionTab: 'overview',
    steps: [
      {
        text: {
          es: 'Revisa tus ingresos independientes o de conducción del mes en Movimientos.',
          en: 'Review this month’s freelance or driving income in Activity.',
        },
      },
      {
        text: {
          es: 'Calcula el 15% para impuestos y mantenimiento con tus números reales.',
          en: 'Calculate 15% for taxes and upkeep using your real numbers.',
        },
      },
      {
        text: {
          es: 'Crea una meta de ahorro para esa reserva en Mi plan.',
          en: 'Create a savings goal for that reserve in My plan.',
        },
      },
    ],
    stepsTotal: 3,
    stepsDone: 0,
  },
];

export function getChallengeStepChecks(
  challenge: ChallengeItem,
  checklists: Record<string, boolean[]> | undefined,
  legacyProgress: Record<string, number> | undefined,
): boolean[] {
  const totalSteps = Math.max(1, challenge.steps.length || challenge.stepsTotal);
  const saved = checklists?.[challenge.id];
  if (Array.isArray(saved)) {
    return Array.from({length: totalSteps}, (_, index) => saved[index] === true);
  }
  const legacyCount = Math.max(0, Math.floor(legacyProgress?.[challenge.id] ?? 0));
  return Array.from({length: totalSteps}, (_, index) => index < legacyCount);
}

export interface LaunchpadMission {
  id: string;
  title: LocalizedText;
  action: LocalizedText;
  capitalRequired: number;
}

export const LAUNCHPAD_MICRO_MISSIONS: LaunchpadMission[] = [
  {
    id: 'lp_1',
    title: {
      es: 'Día 1: Haz lista de 5 artículos vendibles en casa',
      en: 'Day 1: List 5 unused home items to sell',
    },
    action: {
      es: 'Electrónica olvidada, libros o ropa en buen estado pueden darte 1 o 2 semanas extra de comida sin pedir prestado.',
      en: 'Unused electronics, books, or gear can add 1 to 2 extra weeks of grocery buffer without debt.',
    },
    capitalRequired: 0,
  },
  {
    id: 'lp_2',
    title: {
      es: 'Día 2: Pausa suscripciones no esenciales y revisa descuentos',
      en: 'Day 2: Pause non-essential subscriptions & check relief rates',
    },
    action: {
      es: 'Pausa plataformas de video y aplicaciones pagas temporalmente para estirar tus semanas de estabilidad.',
      en: 'Pause paid apps temporarily and check local student or job-seeker transit discounts.',
    },
    capitalRequired: 0,
  },
  {
    id: 'lp_3',
    title: {
      es: 'Día 3: Ofrece 1 servicio rápido sin invertir dinero',
      en: 'Day 3: Pick 1 zero-cost quick service (tutoring, errands, tech help)',
    },
    action: {
      es: 'Ofrece tutorías, mandados, traducción o ayuda técnica a conocidos evitando préstamos informales caros.',
      en: 'Offer one clear skill to neighbors or trusted local boards, avoiding costly cash advances.',
    },
    capitalRequired: 0,
  },
  {
    id: 'lp_4',
    title: {
      es: 'Día 4: Inscríbete en 1 curso público gratuito',
      en: 'Day 4: Enroll in 1 free public or nonprofit course',
    },
    action: {
      es: 'Usa los recursos gratuitos verificados en la sección Retos y recursos en vez de endeudarte con cursos privados.',
      en: 'Use the verified free resources under Challenges & guides instead of paying for private courses on credit.',
    },
    capitalRequired: 0,
  },
];
