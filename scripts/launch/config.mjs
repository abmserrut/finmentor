import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

export const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const LAUNCH_DIR = path.join(ROOT_DIR, 'launch');
export const GALLERY_DIR = path.join(LAUNCH_DIR, 'gallery');
export const PUBLIC_LAUNCH_DIR = path.join(ROOT_DIR, 'public', 'launch');

export const FPS = 30;
export const MASTER_WIDTH = 1920;
export const MASTER_HEIGHT = 1080;
export const LOOP_WIDTH = 1280;
export const LOOP_HEIGHT = 720;
export const LOOP_DURATION = 20;
export const POSTER_WIDTH = 1280;
export const POSTER_HEIGHT = 720;
export const GALLERY_WIDTH = 1270;
export const GALLERY_HEIGHT = 760;

export const SCENE_LEAD = 0.28;
export const SCENE_TAIL = 0.42;
export const SINGLE_LEAD = 0.5;
export const SINGLE_TAIL = 1.2;

export const COLORS = {
  canvas: '#102328',
  surface: '#17343A',
  border: '#406068',
  text: '#F6F8F2',
  secondary: '#B2C6C8',
  accent: '#56D4C3',
  mint: '#7AD692',
  coral: '#FF8176',
  amber: '#FFC05A',
  ink: '#0B2024',
};

export const GRADIENT =
  'linear-gradient(135deg, #56D4C3 0%, #7AD692 38%, #FFC05A 72%, #FF8176 100%)';

export const LOCALES = {
  en: {
    lang: 'en',
    htmlLang: 'en',
    browserLocale: 'en-US',
    voice: 'en-US-AndrewMultilingualNeural',
    rate: '-4%',
    disclaimer:
      'Educational simulations only. Not regulated financial, tax, or investment advice.',
    files: {
      masterMp4: 'finmentor-ph-16x9.mp4',
      masterSrt: 'finmentor-captions-en.srt',
      galleryDir: 'gallery',
      loopMp4: 'finmentor-hero-loop.mp4',
      posterJpg: 'finmentor-poster.jpg',
      loopVtt: 'finmentor-captions-en.vtt',
    },
    metadata: {
      masterTitle: 'FinMentor launch video',
      loopTitle: 'FinMentor hero loop',
    },
    scenes: [
      {
        id: 'hook',
        label: 'Zero bank logins',
        kicker: 'Private by design',
        narration:
          "Most money apps ask for your bank password first. FinMentor doesn't.",
      },
      {
        id: 'launcher',
        label: 'Start in one click',
        kicker: 'Launcher',
        narration:
          'Open FinMentor and start privately on your device. Try the guided setup or explore six realistic profiles in one click.',
      },
      {
        id: 'overview',
        label: 'My plan at a glance',
        kicker: 'My plan',
        narration:
          'My plan keeps things calm: three clear numbers, one next step, and extra details neatly collapsed until you need them.',
      },
      {
        id: 'import',
        label: 'Activity and private import',
        kicker: 'Activity',
        narration:
          'Search and filter your activity right on top. When you import a spreadsheet, files are read locally with account numbers masked.',
      },
      {
        id: 'debt',
        label: 'Everyday plan and investing ladder',
        kicker: 'Simulator',
        narration:
          'In Simulator, compare Avalanche and Snowball with exact math, or open Advanced investing for the interactive readiness ladder.',
      },
      {
        id: 'tutor',
        label: 'Guided Tutor and notes',
        kicker: 'Tutor',
        narration:
          'The Tutor opens with a calm five-step local planner, natural quick questions, and a collapsible Tools panel with saved notes.',
      },
      {
        id: 'privacy',
        label: 'Settings and real switches',
        kicker: 'Settings & privacy',
        narration:
          'Unified Settings gathers Profile, Privacy, and About in one place, with real ON and OFF switches for Local-Only mode.',
      },
      {
        id: 'responsive',
        label: 'Desktop and 360 px mobile',
        kicker: 'Installable PWA',
        narration:
          'One workspace adapts from desktop to a 360-pixel phone and installs cleanly as a web app with no app store needed.',
      },
      {
        id: 'outro',
        label: 'Try FinMentor',
        kicker: 'Bank-free finance',
        narration:
          'FinMentor. Calm, private, bank-free planning built around real life. Try it free today.',
      },
    ],
    loopCaptions: [
      {
        start: 0,
        end: 2.8,
        text: 'Your money. Zero bank logins.',
      },
      {
        start: 2.8,
        end: 5.6,
        text: 'Start with guided setup or explore six realistic profiles on your device.',
      },
      {
        start: 5.6,
        end: 8.6,
        text: 'My plan shows Money in, Essential bills, Left over, and one clear Next step.',
      },
      {
        start: 8.6,
        end: 11,
        text: 'Activity stays focused, with local spreadsheet import hiding account numbers.',
      },
      {
        start: 11,
        end: 13.4,
        text: 'Simulator compares Avalanche and Snowball and adds an interactive investing ladder.',
      },
      {
        start: 13.4,
        end: 16.6,
        text: 'Plan calmly with the Tutor, natural quick questions, and real Local-Only switches.',
      },
      {
        start: 16.6,
        end: 20,
        text: 'Zero bank logins. ES / EN. Offline PWA. Educational simulations only.',
      },
    ],
    profiles: [
      {name: 'Ana', detail: 'Panama · Semi-monthly'},
      {name: 'Carlos', detail: 'LATAM · Bi-weekly'},
      {name: 'Morales Family', detail: 'Household · Semi-monthly'},
      {name: 'Sofia', detail: 'US · Bi-weekly (26 pays)'},
      {name: 'Roberto', detail: 'Spain · Monthly (14 pays)'},
      {name: 'Mateo', detail: 'Fresh start · $0 income'},
    ],
    promptHighlight: 'bi-weekly pay (26 pays per year)',
    copy: {
      brandTagline: 'Bank-free personal finance',
      loopFooterLeft: 'Local-Only by default. Zero bank logins.',
      loopFooterRight: 'FINMENTOR · LAUNCH LOOP',
      winLauncher: 'FinMentor · Launcher',
      winOverview: 'FinMentor · My plan · Sofia Rivera',
      winImport: 'FinMentor · Activity · Column Mapping Preview',
      winDebt: 'FinMentor · Simulator · Everyday plan',
      winTutor: 'FinMentor · Tutor · Guided planner & quick questions',
      winPrivacy: 'FinMentor · Settings · Privacy',
      winDesktop: 'FinMentor · My plan (desktop)',
      s1Eyebrow: 'Bank-free personal finance',
      s1TitleHtml: 'Your money. <span class="grad">Zero bank logins.</span>',
      s1Lead: 'Calm, private planning built around real paydays.',
      s1BankKicker: 'Typical money app',
      s1BankLabel: 'Bank password',
      s1BankNote: 'Asked before you see a budget',
      s1FmTitle: 'Four core views, zero clutter',
      s1Chips: ['My plan · Activity', 'Simulator · Tutor', 'Local-Only'],
      s1LoopChips: ['4 core views', 'Local-Only switches', 'ES / EN', 'Offline PWA'],
      s2Eyebrow: 'Launcher',
      s2Heading: 'Start privately on your device.',
      s2Lead: 'Begin with Guided setup or explore six realistic profiles. No bank login required.',
      s2GuidedTitle: 'Guided setup',
      s2GuidedDesc: 'Step-by-step setup, or jump straight to My plan with your own numbers.',
      s2Regions: 'Panama · LATAM · US · Spain · Household · Fresh start',
      s3Eyebrow: 'My plan',
      s3Heading: 'Calm numbers first. Details when you ask.',
      s3HeadingCompact: 'Three KPIs and one next step.',
      s3Cards: [
        {
          label: 'Three clear KPIs',
          title: 'Money in, Essential bills, Left over.',
          text: 'See your real monthly balance for <b>bi-weekly (26 pays/yr)</b>, semi-monthly, or monthly pay without visual noise.',
        },
        {
          label: 'One Next step card',
          title: 'Action tailored to your numbers.',
          text: 'Points to the single most helpful move right now, based on your real income, bills, and savings.',
        },
        {
          label: 'Collapsed disclosures',
          title: 'Budget breakdown, budgets, and goals.',
          text: 'Secondary panels stay neatly folded with one-line summaries, ready whenever you expand them.',
        },
        {
          label: 'Hybrid commute',
          title: 'Transit plus occasional fuel.',
          text: 'Essential commute tracks <b>$42.00 of $60.00</b> inside Budget breakdown, with on-demand rides separate.',
        },
      ],
      s3LoopCards: [
        {
          label: 'Three KPIs',
          title: 'Money in, bills, Left over',
          text: 'Clear monthly view for real pay cycles.',
        },
        {
          label: 'One Next step',
          title: 'Focused guidance',
          text: 'One calm action tailored to your state.',
        },
        {
          label: 'Progressive detail',
          title: 'Folded until needed',
          text: 'Category budgets, goals, and breakdown.',
        },
        {
          label: 'Hybrid commute',
          title: 'Essential commute $42.00 / $60',
          text: 'On-demand rides tracked separately.',
        },
      ],
      s4Eyebrow: 'Activity',
      s4Heading: 'Activity up front. Import when you need it.',
      s4HeadingCompact: 'Search first. Private import below.',
      s4Cards: [
        {
          label: 'List and filters on top',
          title: 'Search transactions fast.',
          text: 'Import file and subscriptions stay collapsed so your daily list, search, and filters lead the screen.',
        },
        {
          label: 'Account numbers masked',
          title: 'Personal details stay out.',
          text: 'Preview rows show <b>[TARJETA] 8842</b>, never the full account or card number.',
        },
        {
          label: 'Read locally, then discarded',
          title: 'Files stay on your device.',
          text: 'The original CSV or Excel file is discarded right away. Nothing is uploaded to read it.',
        },
      ],
      s4LoopCards: [
        {
          label: 'Search and filters first',
          title: 'Calm activity list on top',
          text: 'Import and subscriptions neatly collapsed.',
        },
        {
          label: 'Account numbers masked',
          title: 'Personal details stay out',
          text: 'Shows <b>[TARJETA] 8842</b>, never the full number.',
        },
        {
          label: 'Read locally, then discarded',
          title: 'Files stay on your device',
          text: 'Nothing is uploaded to read your statement.',
        },
      ],
      s4Chips: ['List & filters first', 'Numbers masked', 'Local read'],
      s4LoopChips: ['List on top', 'Numbers masked'],
      s5Eyebrow: 'Simulator',
      s5Heading: 'Avalanche vs Snowball with exact math.',
      s5HeadingCompact: 'Everyday plan & investing ladder.',
      s5MinLabel: 'Minimum payments',
      s5MinSub: 'total interest over 53 months',
      s5ExtraLabel: 'Extra $100 / month',
      s5SaveSubPrefix: '',
      s5SaveSubSuffix: ' interest saved, debt-free in 19 months',
      s5StrategyAvalanche: 'Avalanche',
      s5StrategySnowball: 'Snowball',
      s5GapLabel: 'Strategy gap',
      s5GapSub: 'Avalanche saves this much more than Snowball for this profile',
      s5LoopGapSub: 'Avalanche saves more than Snowball for this profile',
      s5Note: 'Includes an honest 0-debt empty state and an Advanced investing tab with an interactive ladder.',
      s5LoopNote: 'Honest 0-debt state plus Advanced investing tab.',
      s6Eyebrow: 'Tutor',
      s6Heading: 'Guided 5-step planner. Natural questions.',
      s6QuoteLabel: 'Calm local planner · no data sent',
      s6Features: [
        '<b>5-step local planner.</b> Start from a calm goal picker and build a simple plan offline in Local-Only mode.',
        '<b>Natural quick questions.</b> Plain-language starters in English or Spanish without awkward templates.',
        '<b>Collapsed Tools panel.</b> Notes, plans, and calculators stay one click away when you want them.',
        '<b>Exact calculations.</b> Tested code handles every calculation. The Tutor explains, never guesses.',
      ],
      s6LoopBullets: [
        '<b>5-step local planner.</b> Calm, skip-friendly guided questions.',
        '<b>Tools collapsed.</b> Notes and plans stay one click away.',
        '<b>Code does the math.</b> The Tutor explains in plain words.',
      ],
      s7Eyebrow: 'Settings · Privacy',
      s7Heading: 'Real switches. This device only.',
      s7Lead: 'Profile, Privacy, and About & plans live inside one unified Settings area.',
      s7Cards: [
        {
          label: 'Local-Only switch',
          title: 'Accessible ON / OFF control.',
          text: 'When Local-Only is on, <b>online Tutor requests pause</b> and zero coaching calls leave your device.',
        },
        {
          label: 'Zero bank logins',
          title: 'No bank passwords, ever.',
          text: 'Start with a sample profile or enter your own numbers privately.',
        },
        {
          label: 'Local backups and restore',
          title: 'Your data, on your device.',
          text: 'Download or restore a local backup copy with built-in checks.',
        },
        {
          label: 'Honest PWA install',
          title: 'Desktop, Android Chrome, and iOS.',
          text: 'Clear install tips in every menu, with zero fake badges or store pressure.',
        },
      ],
      s7LoopCard0Title: 'Accessible ON / OFF Local-Only switch',
      s7LoopCard0Text: 'Online help pauses while Local-Only is on.',
      s7LoopCard1Text: 'Unified Settings: Profile, Privacy, About & plans.',
      s7LoopChips: ['0 bank logins', 'Real switches'],
      s8Eyebrow: 'One calm workspace',
      s8Heading: 'Desktop to 360 px phone.',
      s8Lead: 'Four core destinations plus Settings adapt cleanly to a 360-pixel mobile viewport and install as a PWA.',
      s8PhoneTag: 'mobile viewport',
      s8Chips: ['No horizontal overflow', 'Offline PWA'],
      s9TitleHtml: 'Calm, private, <span class="grad">bank-free finance.</span>',
      s9Sub: 'Four core views, unified Settings, and zero bank logins.',
      s9Facts: [
        {b: '4 core views', span: 'My plan, Activity, Simulator, Tutor'},
        {b: 'Real switches', span: 'Local-Only ON / OFF control'},
        {b: 'ES / EN', span: 'Independent bilingual UI'},
        {b: 'Offline PWA', span: 'Desktop, Android, and iOS'},
      ],
      s9Cta: 'Try it free today',
      poster: {
        eyebrow: 'Bank-free personal finance',
        titleHtml: 'Calm, private finance. <span class="grad">Zero bank logins.</span>',
        sub: 'Four core views, guided setup, exact debt math, and unified Settings with real Local-Only switches.',
        facts: [
          {b: '4 views', span: 'plus Settings'},
          {b: 'Local-Only', span: 'real switch'},
          {b: 'ES / EN', span: 'bilingual'},
          {b: 'Offline PWA', span: 'installable'},
        ],
        badge: 'Guided setup · 6 realistic profiles',
        windowTitle: 'FinMentor · Launcher',
      },
      gallery: {
        slide1Eyebrow: 'Redesigned workspace · 01',
        slide1Kicker: 'Bank-free personal finance',
        slide1TitleHtml: 'Calm, private finance. <span class="grad">Zero bank logins.</span>',
        slide1Sub: 'Four core views (My plan, Activity, Simulator, Tutor) plus unified Settings, built around real paydays.',
        slide1Note: 'Guided setup or six realistic profiles. Tested math. No signup.',
        slide1Win: 'FinMentor · Launcher',
        slide2Eyebrow: 'My plan · 02',
        slide2TitleHtml: 'Calm numbers first. <span class="grad">Details when you ask.</span>',
        slide2Sub: 'Three clear KPIs (Money in, Essential bills, Left over), one Next step card, and secondary disclosures neatly folded.',
        slide2Cards: [
          {num: '1', title: 'Three primary KPIs', text: 'Money in, Essential bills, and Left over for semi-monthly, <strong>bi-weekly (26 pays/yr)</strong>, or monthly pay.'},
          {num: '2', accent: 'mint', title: 'One Next step card', text: 'Highlights the single most helpful move right now based on your real income, bills, and savings.'},
          {num: '3', accent: 'amber', title: 'Collapsed disclosures', text: 'Budget breakdown, Category budgets, Savings goals, and Income stay folded with one-line summaries.'},
          {accent: 'mint', title: 'Left-aligned Guided setup', text: 'Launch the calm setup flow anytime from the sidebar with a crisp compass icon.'},
        ],
        slide3Eyebrow: 'Simulator · 03',
        slide3TitleHtml: 'See the <span class="grad">real cost of debt</span> before you commit.',
        slide3Sub: 'Everyday plan compares Avalanche and Snowball with exact math; Advanced investing unlocks the interactive readiness ladder.',
        slide3ToggleA: 'Avalanche (highest rate)',
        slide3ToggleB: 'Snowball (smallest balance)',
        slide3Cards: [
          {num: '1', title: 'Two payoff strategies', text: 'Avalanche targets the highest interest rate first. Snowball clears the smallest balance first.'},
          {num: '2', accent: 'mint', title: 'Exact payoff math', text: 'Minimums cost <strong>$1,955</strong> over 53 months. Adding <strong>$100/month</strong> saves <strong>$1,308</strong> and finishes in 19 months.'},
          {num: '3', accent: 'amber', title: 'Honest states & tabs', text: 'Shows an honest 0-debt empty state plus an <strong>Advanced investing</strong> tab with expandable regional options.'},
        ],
        slide3Pills: ['Exact engine', 'Interactive ladder'],
        slide4Eyebrow: 'Activity & import · 04',
        slide4TitleHtml: 'Activity on top. <span class="grad">Private import below.</span>',
        slide4Sub: 'Search and filters lead the screen. Expand Import file to read CSV or Excel locally with account numbers masked.',
        slide4Cards: [
          {num: '1', title: 'Account details masked before import', text: 'Sample values show <strong>[TARJETA] 8842</strong>, never the full account number.'},
          {title: 'Read locally', text: 'The original file is discarded right away. Nothing is uploaded to read your statement.'},
          {title: 'Column mapping preview', text: 'Match Date, Description, Amount, Account, and optional debit, credit, or type columns before importing.'},
          {title: 'List and filters first', text: 'Import file and subscriptions stay collapsed until you choose to open them.'},
        ],
        slide4Pills: ['Local read', 'Numbers masked'],
        slide5Eyebrow: 'Tutor & notes · 05',
        slide5TitleHtml: 'A calm local planner that <span class="grad">never guesses math.</span>',
        slide5Sub: 'Start with a warm 5-step guided plan offline, pick natural quick questions, or open the collapsed Tools panel for saved notes.',
        slide5Win: 'Tutor · Guided planner',
        slide5Caption: '5-step local planner. Tools collapsed until needed.',
        slide5QuoteLabel: 'Warm guided empty state · Local-Only ready',
        slide5MiniCards: [
          {b: '5-step local planner', span: 'Choose a goal, skip anything unsure, and save straight to My plan.'},
          {b: 'Natural quick questions', span: 'Clear everyday questions with zero awkward template strings.'},
          {b: 'Notes and plans', span: 'Inside Tools: search, pin, edit, copy, and download anytime.'},
          {b: 'Exact engine', span: 'The Tutor explains concepts; tested code does the arithmetic.'},
        ],
        slide6Eyebrow: 'Settings & privacy · 06',
        slide6TitleHtml: 'Unified Settings with <span class="grad">real switches.</span>',
        slide6Sub: 'Profile, Privacy, and About & plans live together. Toggle Local-Only ON or OFF with zero bank logins.',
        slide6Cards: [
          {num: '1', title: 'Real accessible switches', text: 'Toggle <strong>Local-Only</strong> and <strong>Online tutor</strong> with clear ON / OFF keyboard-accessible controls.'},
          {title: 'Zero bank logins', text: 'FinMentor never asks for bank logins or passwords. Start with a sample profile or your own numbers.'},
          {title: 'Local backups and restore', text: 'Download or restore a backup copy on your own device, with built-in browser checks.'},
          {title: 'Honest PWA install', text: 'Clear guides for desktop, Android Chrome, and iOS Safari. Educational simulations only.'},
        ],
        slide6Pills: ['0 bank logins', 'Real switches', 'ES / EN'],
      },
    },
  },
  es: {
    lang: 'es',
    htmlLang: 'es',
    browserLocale: 'es-MX',
    voice: 'es-MX-JorgeNeural',
    rate: '-4%',
    disclaimer:
      'Simulaciones únicamente educativas. No sustituye asesoría financiera, fiscal o legal regulada.',
    files: {
      masterMp4: 'finmentor-ph-16x9-es.mp4',
      masterSrt: 'finmentor-captions-es.srt',
      galleryDir: 'gallery-es',
      loopMp4: 'finmentor-hero-loop-es.mp4',
      posterJpg: 'finmentor-poster-es.jpg',
      loopVtt: 'finmentor-captions-es.vtt',
    },
    metadata: {
      masterTitle: 'Video de lanzamiento de FinMentor',
      loopTitle: 'Recorrido corto de FinMentor',
    },
    scenes: [
      {
        id: 'hook',
        label: 'Cero accesos bancarios',
        kicker: 'Privado desde el inicio',
        narration:
          'Casi todas las aplicaciones de finanzas piden tu contraseña del banco primero. FinMentor no.',
      },
      {
        id: 'launcher',
        label: 'Empieza en un clic',
        kicker: 'Inicio',
        narration:
          'Abre FinMentor y empieza en privado en tu dispositivo. Prueba el plan guiado o explora seis perfiles realistas en un clic.',
      },
      {
        id: 'overview',
        label: 'Mi plan de un vistazo',
        kicker: 'Mi plan',
        narration:
          'Mi plan mantiene la calma: tres números claros, un siguiente paso y los detalles secundarios plegados hasta que los necesites.',
      },
      {
        id: 'import',
        label: 'Movimientos e importación privada',
        kicker: 'Movimientos',
        narration:
          'Busca y filtra tus movimientos arriba. Al importar una hoja de cálculo, se lee en local ocultando números de cuenta.',
      },
      {
        id: 'debt',
        label: 'Plan cotidiano y escalera de inversión',
        kicker: 'Simulador',
        narration:
          'En Simulador compara Avalancha y Bola de nieve con matemática exacta, o abre Inversión avanzada para ver la escalera interactiva.',
      },
      {
        id: 'tutor',
        label: 'Tutor guiado y notas',
        kicker: 'Tutor',
        narration:
          'El Tutor abre con un planificador local de cinco pasos, preguntas rápidas naturales y un panel de Herramientas con tus notas.',
      },
      {
        id: 'privacy',
        label: 'Ajustes e interruptores reales',
        kicker: 'Ajustes y privacidad',
        narration:
          'Ajustes unifica Perfil, Privacidad y Acerca de en un solo lugar, con interruptores reales para el modo Solo local.',
      },
      {
        id: 'responsive',
        label: 'Computadora y móvil de 360 px',
        kicker: 'PWA instalable',
        narration:
          'El mismo espacio se adapta de computadora a un teléfono de 360 píxeles y se instala como app web sin tienda.',
      },
      {
        id: 'outro',
        label: 'Prueba FinMentor',
        kicker: 'Finanzas sin accesos bancarios',
        narration:
          'FinMentor. Finanzas tranquilas, privadas y sin accesos bancarios pensadas para la vida real. Pruébalo gratis hoy.',
      },
    ],
    loopCaptions: [
      {
        start: 0,
        end: 2.8,
        text: 'Tu dinero. Cero accesos bancarios.',
      },
      {
        start: 2.8,
        end: 5.6,
        text: 'Empieza con el plan guiado o explora seis perfiles realistas en tu equipo.',
      },
      {
        start: 5.6,
        end: 8.6,
        text: 'Mi plan muestra Dinero que entra, Gastos esenciales, Te queda y un Siguiente paso.',
      },
      {
        start: 8.6,
        end: 11,
        text: 'Movimientos prioriza la búsqueda e importa hojas de cálculo en local ocultando cuentas.',
      },
      {
        start: 11,
        end: 13.4,
        text: 'Simulador compara Avalancha y Bola de nieve e incluye escalera de inversión interactiva.',
      },
      {
        start: 13.4,
        end: 16.6,
        text: 'Planifica con calma junto al Tutor, preguntas rápidas y el interruptor real Solo local.',
      },
      {
        start: 16.6,
        end: 20,
        text: 'Cero accesos bancarios. ES / EN. Instalable sin conexión. Simulaciones educativas.',
      },
    ],
    profiles: [
      {name: 'Ana', detail: 'Panamá · Quincenal'},
      {name: 'Carlos', detail: 'LATAM · Bisemanal'},
      {name: 'Familia Morales', detail: 'Hogar · Quincenal'},
      {name: 'Sofía', detail: 'EE. UU. · Bisemanal (26 pagos)'},
      {name: 'Roberto', detail: 'España · Mensual (14 pagos)'},
      {name: 'Mateo', detail: 'Reimpulso · $0 ingreso'},
    ],
    promptHighlight: 'pagos bisemanales (26 pagos al año)',
    copy: {
      brandTagline: 'Finanzas personales sin accesos bancarios',
      loopFooterLeft: 'Solo local por defecto. Cero accesos bancarios.',
      loopFooterRight: 'FINMENTOR · RECORRIDO',
      winLauncher: 'FinMentor · Inicio',
      winOverview: 'FinMentor · Mi plan · Sofía Rivera',
      winImport: 'FinMentor · Movimientos · Vista previa de columnas',
      winDebt: 'FinMentor · Simulador · Plan cotidiano',
      winTutor: 'FinMentor · Tutor · Plan guiado y preguntas rápidas',
      winPrivacy: 'FinMentor · Ajustes · Privacidad',
      winDesktop: 'FinMentor · Mi plan (computadora)',
      s1Eyebrow: 'Finanzas personales privadas',
      s1TitleHtml: 'Tu dinero. <span class="grad">Cero accesos bancarios.</span>',
      s1Lead: 'Planificación tranquila y privada para tus días de pago reales.',
      s1BankKicker: 'App financiera típica',
      s1BankLabel: 'Contraseña bancaria',
      s1BankNote: 'La piden antes de mostrarte un presupuesto',
      s1FmTitle: 'Cuatro vistas principales, cero ruido',
      s1Chips: ['Mi plan · Movimientos', 'Simulador · Tutor', 'Solo local'],
      s1LoopChips: ['4 vistas principales', 'Interruptor Solo local', 'ES / EN', 'Sin conexión'],
      s2Eyebrow: 'Inicio',
      s2Heading: 'Empieza en privado en tu dispositivo.',
      s2Lead: 'Empieza con el plan guiado o explora seis perfiles realistas. Sin claves de banco.',
      s2GuidedTitle: 'Plan guiado paso a paso',
      s2GuidedDesc: 'Guía sencilla paso a paso, o ve directo a Mi plan con tus propios números.',
      s2Regions: 'Panamá · LATAM · EE. UU. · España · Hogar · Reimpulso',
      s3Eyebrow: 'Mi plan',
      s3Heading: 'Números claros primero. Detalles cuando los pides.',
      s3HeadingCompact: 'Tres indicadores y un siguiente paso.',
      s3Cards: [
        {
          label: 'Tres indicadores claros',
          title: 'Dinero que entra, Gastos esenciales y Te queda.',
          text: 'Mira tu balance mensual real para pago <b>bisemanal (26 pagos al año)</b>, quincenal o mensual sin ruido visual.',
        },
        {
          label: 'Una tarjeta de Siguiente paso',
          title: 'Acción pensada para tus datos.',
          text: 'Destaca la acción más útil ahora mismo según tus ingresos, gastos y ahorros reales.',
        },
        {
          label: 'Secciones plegadas',
          title: 'Desglose, límites y metas de ahorro.',
          text: 'Los detalles secundarios permanecen plegados con resúmenes de una línea hasta que los abres.',
        },
        {
          label: 'Transporte mixto',
          title: 'Transporte público y gasolina ocasional.',
          text: 'Transporte esencial en <b>$42.00 de $60.00</b> dentro del Desglose; viajes por aplicación aparte.',
        },
      ],
      s3LoopCards: [
        {
          label: 'Tres indicadores',
          title: 'Entra, esenciales y Te queda',
          text: 'Vista mensual clara para tu ciclo real.',
        },
        {
          label: 'Un Siguiente paso',
          title: 'Guía enfocada',
          text: 'Una acción tranquila según tu estado real.',
        },
        {
          label: 'Detalle progresivo',
          title: 'Plegado hasta que lo pides',
          text: 'Límites, metas y desglose del presupuesto.',
        },
        {
          label: 'Transporte mixto',
          title: 'Transporte esencial $42.00 / $60',
          text: 'Viajes por aplicación controlados aparte.',
        },
      ],
      s4Eyebrow: 'Movimientos',
      s4Heading: 'Tu lista primero. Importa cuando lo necesites.',
      s4HeadingCompact: 'Búsqueda arriba. Importación abajo.',
      s4Cards: [
        {
          label: 'Lista y filtros arriba',
          title: 'Encuentra movimientos rápido.',
          text: 'Importar archivo y suscripciones quedan plegados para priorizar tu lista, búsqueda y filtros.',
        },
        {
          label: 'Números de cuenta ocultos',
          title: 'Tus datos personales quedan protegidos.',
          text: 'Las filas muestran <b>[TARJETA] 8842</b>, nunca el número completo.',
        },
        {
          label: 'Lectura local y descarte',
          title: 'Tus archivos no salen del equipo.',
          text: 'La hoja original CSV o Excel se descarta de inmediato. No se sube nada para leerla.',
        },
      ],
      s4LoopCards: [
        {
          label: 'Lista y filtros primero',
          title: 'Movimientos ordenados arriba',
          text: 'Importación y suscripciones plegadas.',
        },
        {
          label: 'Números protegidos',
          title: 'Tu cuenta permanece oculta',
          text: 'Muestra <b>[TARJETA] 8842</b>, nunca el número completo.',
        },
        {
          label: 'Lectura local y descarte',
          title: 'Todo queda en tu equipo',
          text: 'No se sube nada para leer tu estado de cuenta.',
        },
      ],
      s4Chips: ['Lista y filtros', 'Datos ocultos', 'Lectura local'],
      s4LoopChips: ['Lista arriba', 'Datos ocultos'],
      s5Eyebrow: 'Simulador',
      s5Heading: 'Avalancha vs. Bola de nieve con matemática exacta.',
      s5HeadingCompact: 'Plan cotidiano e inversión.',
      s5MinLabel: 'Pagando solo mínimos',
      s5MinSub: 'intereses totales en 53 meses',
      s5ExtraLabel: 'Abono extra $100 / mes',
      s5SaveSubPrefix: 'Ahorro con ',
      s5SaveSubSuffix: ', libre de deuda en 19 meses',
      s5StrategyAvalanche: 'Avalancha',
      s5StrategySnowball: 'Bola de nieve',
      s5GapLabel: 'Diferencia entre planes',
      s5GapSub: 'Avalancha ahorra esto más que Bola de nieve en este perfil',
      s5LoopGapSub: 'Avalancha ahorra más que Bola de nieve en este perfil',
      s5Note: 'Incluye estado honesto sin deudas y pestaña Inversión avanzada con escalera interactiva.',
      s5LoopNote: 'Estado honesto sin deudas y pestaña de inversión.',
      s6Eyebrow: 'Tutor',
      s6Heading: 'Planificador de 5 pasos. Preguntas naturales.',
      s6QuoteLabel: 'Guía local tranquila · sin envíos en línea',
      s6Features: [
        '<b>Planificador local de 5 pasos.</b> Elige una meta y arma tu plan sencillo aun con Solo local activo.',
        '<b>Preguntas rápidas naturales.</b> Sugerencias cotidianas en español o inglés, sin plantillas forzadas.',
        '<b>Panel de Herramientas plegado.</b> Notas, planes y calculadoras a un clic cuando los necesites.',
        '<b>Cálculos exactos.</b> Código probado hace cada operación; el Tutor solo explica.',
      ],
      s6LoopBullets: [
        '<b>Planificador de 5 pasos.</b> Preguntas sencillas que puedes saltar.',
        '<b>Herramientas plegadas.</b> Notas y planes a un clic.',
        '<b>El código calcula.</b> El Tutor explica en palabras claras.',
      ],
      s7Eyebrow: 'Ajustes · Privacidad',
      s7Heading: 'Interruptores reales. Solo en este equipo.',
      s7Lead: 'Perfil, Privacidad y Acerca de viven juntos en un solo panel de Ajustes.',
      s7Cards: [
        {
          label: 'Interruptor Solo local',
          title: 'Control accesible ON / OFF.',
          text: 'Cuando está activo, <b>la ayuda en línea se pausa</b> y ninguna consulta sale de tu dispositivo.',
        },
        {
          label: 'Cero accesos bancarios',
          title: 'Sin contraseñas bancarias, nunca.',
          text: 'Empieza con un perfil de ejemplo o ingresa tus propios datos en privado.',
        },
        {
          label: 'Copias y restauración local',
          title: 'Tus datos siempre en tu equipo.',
          text: 'Descarga o restaura una copia de seguridad local con verificaciones integradas.',
        },
        {
          label: 'Instalación PWA honesta',
          title: 'Escritorio, Android Chrome e iOS.',
          text: 'Guías claras en cada menú, sin sellos falsos ni presiones de tienda.',
        },
      ],
      s7LoopCard0Title: 'Interruptor accesible Solo local',
      s7LoopCard0Text: 'La ayuda en línea se pausa mientras está activo.',
      s7LoopCard1Text: 'Ajustes unificados: Perfil, Privacidad y Acerca de.',
      s7LoopChips: ['0 accesos bancarios', 'Interruptores reales'],
      s8Eyebrow: 'Un solo espacio tranquilo',
      s8Heading: 'De computadora a móvil de 360 px.',
      s8Lead: 'Las cuatro vistas principales y Ajustes se adaptan a un teléfono de 360 píxeles y se instalan como PWA.',
      s8PhoneTag: 'vista móvil',
      s8Chips: ['Sin desborde horizontal', 'PWA sin conexión'],
      s9TitleHtml: 'Finanzas tranquilas, privadas y <span class="grad">sin accesos bancarios.</span>',
      s9Sub: 'Cuatro vistas principales, Ajustes unificados y cero claves bancarias.',
      s9Facts: [
        {b: '4 vistas', span: 'Mi plan, Movimientos, Simulador, Tutor'},
        {b: 'Solo local', span: 'Interruptor real ON / OFF'},
        {b: 'ES / EN', span: 'Interfaz bilingüe propia'},
        {b: 'Sin conexión', span: 'Escritorio, Android e iOS'},
      ],
      s9Cta: 'Pruébalo gratis hoy',
      poster: {
        eyebrow: 'Finanzas personales sin accesos bancarios',
        titleHtml: 'Finanzas claras. <span class="grad">Privadas en tu equipo.</span>',
        sub: 'Cuatro vistas principales, plan guiado, matemática exacta y Ajustes unificados con interruptores reales.',
        facts: [
          {b: '4 vistas', span: 'y Ajustes'},
          {b: 'Solo local', span: 'interruptor real'},
          {b: 'ES / EN', span: 'bilingüe'},
          {b: 'Sin conexión', span: 'instalable'},
        ],
        badge: 'Plan guiado · 6 perfiles realistas',
        windowTitle: 'FinMentor · Inicio',
      },
      gallery: {
        slide1Eyebrow: 'Espacio rediseñado · 01',
        slide1Kicker: 'Finanzas personales sin accesos bancarios',
        slide1TitleHtml: 'Finanzas tranquilas. <span class="grad">Privadas en tu equipo.</span>',
        slide1Sub: 'Cuatro vistas principales (Mi plan, Movimientos, Simulador, Tutor) y Ajustes unificados para tus días de pago reales.',
        slide1Note: 'Plan guiado o seis perfiles realistas. Matemática exacta. Sin registro.',
        slide1Win: 'FinMentor · Inicio',
        slide2Eyebrow: 'Mi plan · 02',
        slide2TitleHtml: 'Números claros primero. <span class="grad">Detalles cuando los pides.</span>',
        slide2Sub: 'Tres indicadores (Dinero que entra, Gastos esenciales, Te queda), un Siguiente paso y secciones secundarias plegadas.',
        slide2Cards: [
          {num: '1', title: 'Tres indicadores clave', text: 'Dinero que entra, Gastos esenciales y Te queda para pago quincenal, <strong>bisemanal (26 pagos/año)</strong> o mensual.'},
          {num: '2', accent: 'mint', title: 'Un Siguiente paso', text: 'Resalta la acción más útil ahora mismo según tus ingresos, gastos y ahorros reales.'},
          {num: '3', accent: 'amber', title: 'Secciones plegadas', text: 'Desglose, Límites por categoría, Metas e Ingreso quedan plegados con resúmenes de una línea.'},
          {accent: 'mint', title: 'Plan guiado alineado', text: 'Abre el flujo guiado cuando quieras desde la barra lateral con su icono de brújula.'},
        ],
        slide3Eyebrow: 'Simulador · 03',
        slide3TitleHtml: 'Mira el <span class="grad">costo real de tu deuda</span> antes de elegir.',
        slide3Sub: 'Plan cotidiano compara Avalancha y Bola de nieve con matemática exacta; Inversión avanzada abre la escalera interactiva.',
        slide3ToggleA: 'Avalancha (interés más alto)',
        slide3ToggleB: 'Bola de nieve (menor saldo)',
        slide3Cards: [
          {num: '1', title: 'Dos estrategias claras', text: 'Avalancha ataca primero la tasa de interés más alta. Bola de nieve liquida primero el saldo menor.'},
          {num: '2', accent: 'mint', title: 'Cálculo exacto', text: 'Los mínimos cuestan <strong>$1,955</strong> en 53 meses. Sumar <strong>$100 al mes</strong> ahorra <strong>$1,308</strong> y termina en 19 meses.'},
          {num: '3', accent: 'amber', title: 'Estados honestos y pestañas', text: 'Estado honesto sin deudas y pestaña <strong>Inversión avanzada</strong> con opciones regionales expandibles.'},
        ],
        slide3Pills: ['Cálculo exacto', 'Escalera interactiva'],
        slide4Eyebrow: 'Movimientos e importación · 04',
        slide4TitleHtml: 'Lista primero. <span class="grad">Importación privada abajo.</span>',
        slide4Sub: 'Búsqueda y filtros lideran la pantalla. Abre Importar archivo para leer CSV o Excel en local ocultando cuentas.',
        slide4Cards: [
          {num: '1', title: 'Datos protegidos antes de importar', text: 'Las filas muestran <strong>[TARJETA] 8842</strong>, nunca el número completo de cuenta.'},
          {title: 'Lectura local', text: 'El archivo original se descarta de inmediato. No se sube nada para leer tu estado de cuenta.'},
          {title: 'Vista previa de columnas', text: 'Alinea fecha, descripción, monto, cuenta y columnas opcionales de cargo, abono o tipo antes de confirmar.'},
          {title: 'Lista y filtros primero', text: 'Importar archivo y suscripciones permanecen plegados hasta que decidas abrirlos.'},
        ],
        slide4Pills: ['Lectura local', 'Datos ocultos'],
        slide5Eyebrow: 'Tutor y notas · 05',
        slide5TitleHtml: 'Un planificador local que <span class="grad">nunca inventa números.</span>',
        slide5Sub: 'Empieza con el plan local de 5 pasos, usa preguntas rápidas naturales o abre Herramientas para tus notas.',
        slide5Win: 'Tutor · Plan guiado',
        slide5Caption: 'Plan local de 5 pasos. Herramientas plegadas.',
        slide5QuoteLabel: 'Estado inicial guiado · listo para Solo local',
        slide5MiniCards: [
          {b: 'Planificador de 5 pasos', span: 'Elige una meta, salta dudas y guarda directo en Mi plan.'},
          {b: 'Preguntas rápidas naturales', span: 'Preguntas cotidianas en español sin plantillas forzadas.'},
          {b: 'Notas y planes', span: 'En Herramientas: busca, fija, edita, copia y descarga.'},
          {b: 'Cálculo exacto', span: 'El Tutor explica conceptos; código probado hace las cuentas.'},
        ],
        slide6Eyebrow: 'Ajustes y privacidad · 06',
        slide6TitleHtml: 'Ajustes unificados con <span class="grad">interruptores reales.</span>',
        slide6Sub: 'Perfil, Privacidad y Acerca de viven juntos. Activa o desactiva Solo local sin accesos bancarios.',
        slide6Cards: [
          {num: '1', title: 'Interruptores reales accesibles', text: 'Activa o apaga <strong>Solo en este equipo</strong> y <strong>Tutor en línea</strong> con controles claros.'},
          {title: 'Cero accesos bancarios', text: 'FinMentor nunca pide usuarios ni contraseñas bancarias. Empieza con un perfil de ejemplo o tus números.'},
          {title: 'Copias y restauración local', text: 'Descarga o restaura una copia de seguridad en tu dispositivo con verificaciones en el navegador.'},
          {title: 'Instalación PWA honesta', text: 'Guías claras para escritorio, Android Chrome e iOS Safari. Simulaciones educativas únicamente.'},
        ],
        slide6Pills: ['0 accesos bancarios', 'Interruptores reales', 'ES / EN'],
      },
    },
  },
};

export function getLocale(lang = 'en') {
  const key = String(lang || 'en').toLowerCase();
  const locale = LOCALES[key];
  if (!locale) {
    throw new Error(`Unsupported locale "${lang}". Use en, es, or all.`);
  }
  return locale;
}

// Backward-compatible EN defaults for any direct imports.
export const TTS_VOICE = LOCALES.en.voice;
export const TTS_RATE = LOCALES.en.rate;
export const DISCLAIMER = LOCALES.en.disclaimer;
export const SCENES = LOCALES.en.scenes;
export const LOOP_CAPTIONS = LOCALES.en.loopCaptions;
export const PROFILES = LOCALES.en.profiles;

export const FONT_FILES = {
  display: path.join(
    ROOT_DIR,
    'node_modules/@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-wght-normal.woff2',
  ),
  sans: path.join(
    ROOT_DIR,
    'node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2',
  ),
  mono400: path.join(
    ROOT_DIR,
    'node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2',
  ),
  mono500: path.join(
    ROOT_DIR,
    'node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2',
  ),
  mono600: path.join(
    ROOT_DIR,
    'node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-600-normal.woff2',
  ),
};

export function loadFontCss() {
  const entries = [
    ['display', '900 100 400 900', FONT_FILES.display],
    ['sans', '400 100 900', FONT_FILES.sans],
    ['mono', '400', FONT_FILES.mono400],
    ['mono', '500', FONT_FILES.mono500],
    ['mono', '600', FONT_FILES.mono600],
  ];
  return entries
    .map(([family, weight, file]) => {
      const base64 = fs.readFileSync(file).toString('base64');
      return `@font-face{font-family:"FM-${family}";font-style:normal;font-weight:${weight};font-display:block;src:url(data:font/woff2;base64,${base64}) format("woff2");}`;
    })
    .join('\n');
}

export function makeWorkDir(prefix = 'finmentor-launch-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

export function ensureDir(dir) {
  fs.mkdirSync(dir, {recursive: true});
  return dir;
}

export function cleanText(value) {
  return String(value)
    .replace(/\u2014/g, ' - ')
    .replace(/\u2013/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

export function imageDataUrl(filePath, mime = 'image/png') {
  return `data:${mime};base64,${fs.readFileSync(filePath).toString('base64')}`;
}

export function markSvg(size, {draw = false, id = 'mark'} = {}) {
  // Official FinMentor bridge mark on a 64x64 viewBox.
  const dash = draw ? `class="arch-draw" id="${id}-arch"` : '';
  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" fill="none" overflow="visible" aria-hidden="true">
    <path ${dash} d="M10 37 C16 22 24 22 32 37" stroke="#56D4C3" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
    <path ${dash} d="M32 37 C40 22 48 22 54 37" stroke="#56D4C3" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="10" cy="37" r="3.6" fill="#FF8176"/>
    <circle cx="54" cy="37" r="3.6" fill="#FF8176"/>
  </svg>`;
}
