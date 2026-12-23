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
          'Open FinMentor and start privately on your device. Explore six realistic profiles in one click.',
      },
      {
        id: 'overview',
        label: 'Pay cycles and envelopes',
        kicker: 'Overview',
        narration:
          'Plan around your real pay cycle: semi-monthly, bi-weekly, or monthly. Track envelopes, savings goals, and hybrid commute costs.',
      },
      {
        id: 'import',
        label: 'Local spreadsheet import',
        kicker: 'Activity and import',
        narration:
          'Import a spreadsheet with no account details. Files are read locally and discarded right away.',
      },
      {
        id: 'debt',
        label: 'Avalanche vs Snowball',
        kicker: 'Simulator and debt',
        narration:
          'Compare Avalanche and Snowball payoff plans with exact math.',
      },
      {
        id: 'tutor',
        label: 'Contextual Tutor',
        kicker: 'Tutor and notes',
        narration:
          'Ask the contextual Tutor in English or Spanish. Tested code handles every calculation.',
      },
      {
        id: 'privacy',
        label: 'Privacy and your data',
        kicker: 'Local-Only mode',
        narration:
          'Turn on Local-Only mode and zero online coaching requests leave your device.',
      },
      {
        id: 'responsive',
        label: 'Desktop and 360 px mobile',
        kicker: 'One workspace',
        narration:
          'The same workspace adapts from desktop to a 360-pixel phone.',
      },
      {
        id: 'outro',
        label: 'Try FinMentor',
        kicker: 'Bank-free finance',
        narration:
          'FinMentor. Clear, private, bank-free finance that fits real life. Try it free today.',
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
        text: 'Start privately on your device with six realistic profiles.',
      },
      {
        start: 5.6,
        end: 8.6,
        text: 'Plan real pay cycles, category envelopes, and savings goals.',
      },
      {
        start: 8.6,
        end: 11,
        text: 'Import spreadsheets locally with account numbers hidden.',
      },
      {
        start: 11,
        end: 13.4,
        text: 'Compare Avalanche and Snowball payoff plans with exact math.',
      },
      {
        start: 13.4,
        end: 16.6,
        text: 'Contextual Tutor prompts use bi-weekly pay of 26 pays per year, with Local-Only on.',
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
      winOverview: 'FinMentor · Overview · Sofia Rivera',
      winImport: 'FinMentor · Activity & import · Column Mapping Preview',
      winDebt: 'FinMentor · Simulator & debt · Avalanche vs Snowball',
      winTutor: 'FinMentor · Tutor drawer · Overview',
      winPrivacy: 'FinMentor · Privacy & your data',
      winDesktop: 'FinMentor · Desktop overview',
      s1Eyebrow: 'Bank-free personal finance',
      s1TitleHtml: 'Your money. <span class="grad">Zero bank logins.</span>',
      s1Lead: 'Clear, private finance that fits real life.',
      s1BankKicker: 'Typical money app',
      s1BankLabel: 'Bank password',
      s1BankNote: 'Asked before you see a budget',
      s1FmTitle: 'Start with your real pay cycle',
      s1Chips: ['No bank logins', 'Local-Only', 'Private on your device'],
      s1LoopChips: ['0 bank logins', 'Local-Only default', 'ES / EN', 'Offline PWA'],
      s2Eyebrow: 'Launcher',
      s2Heading: 'Start privately on your device.',
      s2Lead: 'Six realistic profiles. One click each. No bank login required.',
      s2GuidedTitle: 'Set up with the Tutor',
      s2GuidedDesc: 'Guided setup, or start manually with your own numbers.',
      s2Regions: 'Panama · LATAM · US · Spain · Household · Fresh start',
      s3Eyebrow: 'Overview',
      s3Heading: 'Pay cycles, envelopes, and goals in one view.',
      s3HeadingCompact: 'Pay cycles, envelopes, and goals.',
      s3Cards: [
        {
          label: 'Pay cycle',
          title: 'Semi-monthly, bi-weekly, or monthly.',
          text: '<b>Bi-weekly (26 pays/yr)</b> selected for Sofia. Monthly (12 or 14 pays) and semi-monthly are built in.',
        },
        {
          label: 'Category envelopes',
          title: 'Spending limits with clear warnings.',
          text: 'Housing and utilities <b>$540 / $560</b>, groceries <b>$210 / $230</b>, essential commute <b>$42 / $60</b>, fun fund <b>$65 / $80</b>.',
        },
        {
          label: 'Savings goals',
          title: 'Progress toward what matters.',
          text: 'Emergency fund <b>$600 / $1,500</b> and Spring break trip <b>$250 / $600</b>, updated in place.',
        },
        {
          label: 'Hybrid commute',
          title: 'Transit plus occasional fuel.',
          text: 'Essential commute tracks <b>$42.00 of $60.00</b>, with on-demand rides and delivery tracked separately.',
        },
      ],
      s3LoopCards: [
        {
          label: 'Pay cycle',
          title: 'Bi-weekly (26 pays/yr)',
          text: 'Semi-monthly, bi-weekly, or monthly.',
        },
        {
          label: 'Category envelopes',
          title: 'Clear spending limits',
          text: 'Housing <b>$540 / $560</b>, groceries <b>$210 / $230</b>.',
        },
        {
          label: 'Savings goals',
          title: '$600 emergency, $250 trip',
          text: 'Targets of <b>$1,500</b> and <b>$600</b>, updated in place.',
        },
        {
          label: 'Hybrid commute',
          title: 'Essential commute $42.00 / $60',
          text: 'On-demand rides tracked separately.',
        },
      ],
      s4Eyebrow: 'Activity & import',
      s4Heading: 'Bring a spreadsheet. Share no account details.',
      s4HeadingCompact: 'Spreadsheet import. No account details.',
      s4Cards: [
        {
          label: 'Column mapping preview',
          title: 'Match columns before importing.',
          text: 'Date, Description, Amount, and Account map cleanly with a preview of sample rows.',
        },
        {
          label: 'Account numbers hidden',
          title: 'Personal details stay out.',
          text: 'Sample values show <b>[TARJETA] 8842</b>, never the full account number.',
        },
        {
          label: 'Read locally, then discarded',
          title: 'Files stay on your device.',
          text: 'The original spreadsheet is discarded right away. Nothing is uploaded to read it.',
        },
      ],
      s4LoopCards: [
        {
          label: 'Column mapping preview',
          title: 'Match columns before importing',
          text: 'Date, Description, Amount, and Account.',
        },
        {
          label: 'Account numbers hidden',
          title: 'Personal details stay out',
          text: 'Shows <b>[TARJETA] 8842</b>, never the full number.',
        },
        {
          label: 'Read locally, then discarded',
          title: 'Files stay on your device',
          text: 'Nothing is uploaded to read your statement.',
        },
      ],
      s4Chips: ['Local spreadsheet', 'Numbers hidden', 'Local read'],
      s4LoopChips: ['Local spreadsheet', 'Numbers hidden'],
      s5Eyebrow: 'Simulator & debt',
      s5Heading: 'Avalanche vs Snowball with exact math.',
      s5HeadingCompact: 'Avalanche vs Snowball. Exact math.',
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
      s5Note: '360-month warnings flag any balance that cannot be repaid on the current plan.',
      s5LoopNote: '360-month warnings flag any balance that cannot be repaid.',
      s6Eyebrow: 'Contextual Tutor',
      s6Heading: 'Plain-language help. Exact math.',
      s6QuoteLabel: 'Prompt on Overview · US · Bi-weekly',
      s6Features: [
        '<b>English or Spanish.</b> Plain-language explanations in your workspace language.',
        '<b>Exact calculations.</b> Tested code handles every calculation. The Tutor explains, never guesses.',
        '<b>No auto-send.</b> Prompts are suggestions you choose. Nothing is sent until you ask.',
        '<b>Notes and plans.</b> Save locally, search, pin, and download a copy anytime.',
      ],
      s6LoopBullets: [
        '<b>English or Spanish.</b> Explanations in your workspace language.',
        '<b>No auto-send.</b> Prompts are suggestions you choose.',
        '<b>Code does the math.</b> The Tutor explains, never guesses.',
      ],
      s7Eyebrow: 'Privacy & your data',
      s7Heading: 'This device only.',
      s7Lead: 'Local-Only mode blocks cloud sync and online AI.',
      s7Cards: [
        {
          label: 'Local-Only mode',
          title: 'Blocks cloud sync and online AI.',
          text: 'When Local-Only is on, <b>zero coaching requests leave your device</b>.',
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
          label: 'Honest by design',
          title: 'Every switch runs on your device.',
          text: 'Educational simulations only. Not regulated financial, tax, or investment advice.',
        },
      ],
      s7LoopCard0Title: 'Blocks cloud sync and online AI',
      s7LoopCard0Text: 'Zero online coaching requests leave your device.',
      s7LoopCard1Text: 'No passwords or bank credentials, ever.',
      s7LoopChips: ['0 bank logins', 'Local backups'],
      s8Eyebrow: 'One local workspace',
      s8Heading: 'Desktop to 360 px phone.',
      s8Lead: 'The same workspace, data, and calculations adapt to a 360-pixel mobile viewport.',
      s8PhoneTag: 'mobile viewport',
      s8Chips: ['No horizontal overflow', 'Same local data'],
      s9TitleHtml: 'Clear, private, <span class="grad">bank-free finance.</span>',
      s9Sub: 'Built for real pay cycles, with zero bank logins.',
      s9Facts: [
        {b: '0 bank logins', span: 'No passwords, ever'},
        {b: 'Local-Only default', span: 'Your data stays on device'},
        {b: 'ES / EN', span: 'Independent bilingual UI'},
        {b: 'Offline PWA', span: 'Installable on device'},
      ],
      s9Cta: 'Try it free today',
      poster: {
        eyebrow: 'Bank-free personal finance',
        titleHtml: 'Bank-free finance. <span class="grad">Private on your device.</span>',
        sub: 'Plan real pay cycles, envelopes, savings goals, and debt payoff with zero bank logins.',
        facts: [
          {b: '0', span: 'bank logins'},
          {b: 'Local-Only', span: 'default mode'},
          {b: 'ES / EN', span: 'bilingual'},
          {b: 'Offline PWA', span: 'installable'},
        ],
        badge: 'Six realistic profiles · one click each',
        windowTitle: 'FinMentor · Launcher',
      },
      gallery: {
        slide1Eyebrow: 'Product Hunt launch · 01',
        slide1Kicker: 'Bank-free personal finance',
        slide1TitleHtml: 'Bank-free personal finance. <span class="grad">Private on your device.</span>',
        slide1Sub: 'Plan real pay cycles, envelopes, savings goals, and debt payoff with zero bank logins.',
        slide1Note: 'Six realistic profiles. Tested math. No signup.',
        slide1Win: 'FinMentor · Launcher',
        slide2Eyebrow: 'Real pay cycles · 02',
        slide2TitleHtml: 'Budget around how you <span class="grad">actually get paid.</span>',
        slide2Sub: 'Semi-monthly, bi-weekly, or monthly. Category envelopes, savings goals, and hybrid commute in one calm view.',
        slide2Cards: [
          {num: '1', title: 'Real pay cycles', text: 'Semi-monthly, bi-weekly (26 pays/yr), or monthly (12 or 14 pays/yr) with regional currencies.'},
          {num: '2', accent: 'mint', title: 'Category envelopes', text: 'Housing and utilities <strong>$540 / $560</strong>, groceries <strong>$210 / $230</strong>, essential commute <strong>$42 / $60</strong>, fun fund <strong>$65 / $80</strong>.'},
          {num: '3', accent: 'amber', title: 'Savings goals', text: 'Emergency fund <strong>$600 / $1,500</strong> and Spring break trip <strong>$250 / $600</strong>, updated in place.'},
          {accent: 'mint', title: 'Hybrid commute built in', text: 'Transit plus occasional fuel tracked at <strong>$42.00</strong> of <strong>$60.00</strong>. On-demand rides are tracked separately.'},
        ],
        slide3Eyebrow: 'Debt checkup · 03',
        slide3TitleHtml: 'See the <span class="grad">real cost of debt</span> before you commit.',
        slide3Sub: 'Compare minimum payments, Avalanche, and Snowball with exact math and honest payoff curves.',
        slide3ToggleA: 'Avalanche (highest rate)',
        slide3ToggleB: 'Snowball (smallest balance)',
        slide3Cards: [
          {num: '1', title: 'Two payoff strategies', text: 'Avalanche targets the highest interest rate first. Snowball clears the smallest balance first.'},
          {num: '2', accent: 'mint', title: 'Exact payoff math', text: 'Minimums cost <strong>$1,955</strong> over 53 months. Adding <strong>$100/month</strong> saves <strong>$1,308</strong> and finishes in 19 months.'},
          {num: '3', accent: 'amber', title: 'Honest comparison', text: 'Avalanche saves <strong>$17.51 more</strong> than Snowball for this profile, and the app shows 360-month warnings when a balance cannot be repaid.'},
        ],
        slide3Pills: ['Exact engine', 'No black-box charts'],
        slide4Eyebrow: 'Private imports · 04',
        slide4TitleHtml: 'Bring a spreadsheet. <span class="grad">Leave account numbers out.</span>',
        slide4Sub: 'Local spreadsheet import runs in your browser with column preview and automatic hiding of account and card numbers.',
        slide4Cards: [
          {num: '1', title: 'Account details hidden before import', text: 'Sample values show <strong>[TARJETA] 8842</strong>, never the full account number.'},
          {title: 'Read locally', text: 'The original file is discarded right away. Nothing is uploaded to read your statement.'},
          {title: 'Column mapping preview', text: 'Match Date, Description, Amount, Account, and optional debit, credit, or type columns before importing.'},
          {title: 'Your own format', text: 'Paste a bank statement table or upload a local spreadsheet, then review sample rows before confirming.'},
        ],
        slide4Pills: ['Local read', 'Numbers hidden'],
        slide5Eyebrow: 'Contextual Tutor & notes · 05',
        slide5TitleHtml: 'Plain-language help that <span class="grad">never invents the math.</span>',
        slide5Sub: 'Contextual prompts follow your real pay cycle. Notes and plans stay searchable on your device.',
        slide5Win: 'Tutor drawer · Overview',
        slide5Caption: 'No auto-send. You choose when to ask.',
        slide5QuoteLabel: 'Prompt on Overview · US · bi-weekly',
        slide5MiniCards: [
          {b: 'Notes and plans', span: 'Search, pin, edit, copy, and download anytime.'},
          {b: '26 pays per year', span: 'Context uses your real bi-weekly pay cycle, 26 pays per year.'},
          {b: 'ES / EN', span: 'Independent workspace language in English or Spanish.'},
          {b: 'Exact engine', span: 'The Tutor explains concepts; tested code does the arithmetic.'},
        ],
        slide6Eyebrow: 'Privacy & your data · 06',
        slide6TitleHtml: 'Private by default, with <span class="grad">no fake badges.</span>',
        slide6Sub: 'Local-Only mode blocks cloud sync and online AI. Every switch runs directly on your device.',
        slide6Cards: [
          {num: '1', title: 'Local-Only default', text: 'Keep everything on this device. Blocks cloud sync and online AI, with zero data leaving your device.'},
          {title: 'Zero bank logins', text: 'FinMentor never asks for bank logins or passwords. Start with a sample profile or your own numbers.'},
          {title: 'Local backups and restore', text: 'Download or restore a backup copy on your own device, with built-in browser checks.'},
          {title: 'Honest by design', text: 'No fake badges or empty claims. Educational simulations only, not regulated financial advice.'},
        ],
        slide6Pills: ['0 bank logins', 'Local snapshots', 'ES / EN'],
      },
    },
  },
  es: {
    lang: 'es',
    htmlLang: 'es',
    browserLocale: 'es-PA',
    voice: 'es-PA-RobertoNeural',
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
          'Abre FinMentor y empieza en privado en tu dispositivo. Explora seis perfiles realistas con un solo clic.',
      },
      {
        id: 'overview',
        label: 'Ciclos de pago y sobres',
        kicker: 'Resumen',
        narration:
          'Planifica según tu ciclo real de pago: quincenal, bisemanal o mensual. Lleva el control de sobres, metas de ahorro y transporte diario.',
      },
      {
        id: 'import',
        label: 'Importación local de archivos',
        kicker: 'Movimientos y archivo',
        narration:
          'Importa tu hoja de cálculo sin compartir datos de cuenta. El archivo se lee en tu equipo y se descarta de inmediato.',
      },
      {
        id: 'debt',
        label: 'Avalancha o Bola de nieve',
        kicker: 'Simulador y deudas',
        narration:
          'Compara los planes Avalancha y Bola de nieve con matemática exacta.',
      },
      {
        id: 'tutor',
        label: 'Tutor contextual',
        kicker: 'Tutor y notas',
        narration:
          'Consulta al Tutor contextual en español o inglés. Cada cálculo se hace con código probado y exacto.',
      },
      {
        id: 'privacy',
        label: 'Privacidad y tus datos',
        kicker: 'Modo Solo local',
        narration:
          'Con el modo Solo local activo, ninguna consulta en línea sale de tu dispositivo.',
      },
      {
        id: 'responsive',
        label: 'Computadora y móvil de 360 px',
        kicker: 'Un solo espacio',
        narration:
          'El mismo espacio de trabajo se adapta de tu computadora a un teléfono de 360 píxeles.',
      },
      {
        id: 'outro',
        label: 'Prueba FinMentor',
        kicker: 'Finanzas sin contraseñas bancarias',
        narration:
          'FinMentor. Finanzas claras, privadas y sin accesos bancarios para tu vida real. Pruébalo gratis hoy.',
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
        text: 'Empieza en privado en tu dispositivo con seis perfiles realistas.',
      },
      {
        start: 5.6,
        end: 8.6,
        text: 'Planifica ciclos de pago reales, sobres y metas de ahorro.',
      },
      {
        start: 8.6,
        end: 11,
        text: 'Importa hojas de cálculo en local ocultando los números de cuenta.',
      },
      {
        start: 11,
        end: 13.4,
        text: 'Compara Avalancha y Bola de nieve con matemática exacta.',
      },
      {
        start: 13.4,
        end: 16.6,
        text: 'El Tutor usa tu pago bisemanal de 26 pagos al año, con Solo local activo.',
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
      winOverview: 'FinMentor · Resumen · Sofía Rivera',
      winImport: 'FinMentor · Movimientos · Vista previa de columnas',
      winDebt: 'FinMentor · Simulador y deudas · Avalancha vs. Bola de nieve',
      winTutor: 'FinMentor · Panel del Tutor · Resumen',
      winPrivacy: 'FinMentor · Privacidad y tus datos',
      winDesktop: 'FinMentor · Vista de computadora',
      s1Eyebrow: 'Finanzas personales privadas',
      s1TitleHtml: 'Tu dinero. <span class="grad">Cero accesos bancarios.</span>',
      s1Lead: 'Finanzas claras y privadas pensadas para la vida real.',
      s1BankKicker: 'App financiera típica',
      s1BankLabel: 'Contraseña bancaria',
      s1BankNote: 'La piden antes de mostrarte un presupuesto',
      s1FmTitle: 'Empieza con tu ciclo real de pago',
      s1Chips: ['Sin accesos bancarios', 'Solo local', 'Privado en tu equipo'],
      s1LoopChips: ['0 accesos bancarios', 'Solo local por defecto', 'ES / EN', 'Sin conexión'],
      s2Eyebrow: 'Inicio',
      s2Heading: 'Empieza en privado en tu dispositivo.',
      s2Lead: 'Seis perfiles realistas. Un clic cada uno. Sin iniciar sesión en tu banco.',
      s2GuidedTitle: 'Configurar con el Tutor',
      s2GuidedDesc: 'Guía paso a paso, o empieza manualmente con tus propios números.',
      s2Regions: 'Panamá · LATAM · EE. UU. · España · Hogar · Reimpulso',
      s3Eyebrow: 'Resumen',
      s3Heading: 'Ciclos de pago, sobres y metas en un solo lugar.',
      s3HeadingCompact: 'Ciclos de pago, sobres y metas.',
      s3Cards: [
        {
          label: 'Ciclo de pago',
          title: 'Quincenal, bisemanal o mensual.',
          text: '<b>Pago bisemanal (26 pagos al año)</b> activo para Sofía. Incluye mensual (12 o 14 pagos) y quincenal.',
        },
        {
          label: 'Sobres por categoría',
          title: 'Límites claros con avisos útiles.',
          text: 'Vivienda y servicios <b>$540 / $560</b>, supermercado <b>$210 / $230</b>, transporte esencial <b>$42 / $60</b>, gustos <b>$65 / $80</b>.',
        },
        {
          label: 'Metas de ahorro',
          title: 'Avance visible en lo que importa.',
          text: 'Fondo de emergencia <b>$600 / $1,500</b> y viaje de vacaciones <b>$250 / $600</b>, actualizados al instante.',
        },
        {
          label: 'Transporte mixto',
          title: 'Transporte público y gasolina ocasional.',
          text: 'Transporte esencial en <b>$42.00 de $60.00</b>; viajes y entregas por aplicación se separan aparte.',
        },
      ],
      s3LoopCards: [
        {
          label: 'Ciclo de pago',
          title: 'Bisemanal (26 pagos al año)',
          text: 'Quincenal, bisemanal o mensual.',
        },
        {
          label: 'Sobres por categoría',
          title: 'Límites claros de gasto',
          text: 'Vivienda <b>$540 / $560</b>, supermercado <b>$210 / $230</b>.',
        },
        {
          label: 'Metas de ahorro',
          title: '$600 emergencia, $250 viaje',
          text: 'Metas de <b>$1,500</b> y <b>$600</b>, actualizadas al momento.',
        },
        {
          label: 'Transporte mixto',
          title: 'Transporte esencial $42.00 / $60',
          text: 'Viajes por aplicación controlados aparte.',
        },
      ],
      s4Eyebrow: 'Movimientos y archivo',
      s4Heading: 'Trae tu hoja de cálculo. Sin datos de cuenta.',
      s4HeadingCompact: 'Importa en local. Sin datos de cuenta.',
      s4Cards: [
        {
          label: 'Vista previa de columnas',
          title: 'Alinea tus columnas antes de importar.',
          text: 'Fecha, descripción, monto y cuenta se organizan con filas de ejemplo.',
        },
        {
          label: 'Números de cuenta ocultos',
          title: 'Tus datos personales quedan protegidos.',
          text: 'Las filas muestran <b>[TARJETA] 8842</b>, nunca el número completo.',
        },
        {
          label: 'Lectura local y descarte',
          title: 'Tus archivos no salen del equipo.',
          text: 'La hoja original se descarta de inmediato. No se sube nada para leerla.',
        },
      ],
      s4LoopCards: [
        {
          label: 'Vista previa de columnas',
          title: 'Revisa antes de importar',
          text: 'Fecha, descripción, monto y cuenta.',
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
      s4Chips: ['Hoja de cálculo', 'Datos ocultos', 'Lectura local'],
      s4LoopChips: ['Hoja de cálculo', 'Datos ocultos'],
      s5Eyebrow: 'Simulador y deudas',
      s5Heading: 'Avalancha vs. Bola de nieve con matemática exacta.',
      s5HeadingCompact: 'Avalancha vs. Bola de nieve. Exacto.',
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
      s5Note: 'Alertas de 360 meses señalan cualquier deuda que no se liquida con el plan actual.',
      s5LoopNote: 'Alertas de 360 meses para deudas que no se liquidan.',
      s6Eyebrow: 'Tutor contextual',
      s6Heading: 'Explicaciones claras. Matemática exacta.',
      s6QuoteLabel: 'Sugerencia en Resumen · EE. UU. · Bisemanal',
      s6Features: [
        '<b>Español o inglés.</b> Explicaciones sencillas en el idioma que elijas.',
        '<b>Cálculos exactos.</b> Código probado hace cada operación; el Tutor solo explica.',
        '<b>Sin envíos automáticos.</b> Las preguntas son sugerencias que tú decides usar.',
        '<b>Notas y planes.</b> Guarda en tu equipo, busca, fija y descarga copias cuando quieras.',
      ],
      s6LoopBullets: [
        '<b>Español o inglés.</b> Explicaciones claras en tu idioma.',
        '<b>Sin envíos automáticos.</b> Tú decides cuándo preguntar.',
        '<b>El código calcula.</b> El Tutor explica sin inventar números.',
      ],
      s7Eyebrow: 'Privacidad y tus datos',
      s7Heading: 'Solo en este dispositivo.',
      s7Lead: 'El modo Solo local bloquea la nube y las consultas en línea.',
      s7Cards: [
        {
          label: 'Modo Solo local',
          title: 'Bloquea nube e IA en línea.',
          text: 'Cuando está activo, <b>ninguna consulta sale de tu dispositivo</b>.',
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
          label: 'Transparencia total',
          title: 'Cada interruptor corre en tu equipo.',
          text: 'Simulaciones únicamente educativas. No sustituye asesoría financiera regulada.',
        },
      ],
      s7LoopCard0Title: 'Bloquea nube e IA en línea',
      s7LoopCard0Text: 'Ninguna consulta en línea sale de tu equipo.',
      s7LoopCard1Text: 'Sin contraseñas ni accesos bancarios, nunca.',
      s7LoopChips: ['0 accesos bancarios', 'Copias locales'],
      s8Eyebrow: 'Un solo espacio local',
      s8Heading: 'De computadora a móvil de 360 px.',
      s8Lead: 'El mismo espacio, tus datos y cálculos se adaptan a un teléfono de 360 píxeles.',
      s8PhoneTag: 'vista móvil',
      s8Chips: ['Sin desborde horizontal', 'Mismos datos locales'],
      s9TitleHtml: 'Finanzas claras, privadas y <span class="grad">sin accesos bancarios.</span>',
      s9Sub: 'Hecho para tu ciclo real de pago, sin contraseñas de banco.',
      s9Facts: [
        {b: '0 accesos', span: 'Sin contraseñas bancarias'},
        {b: 'Solo local', span: 'Tus datos en tu equipo'},
        {b: 'ES / EN', span: 'Interfaz bilingüe propia'},
        {b: 'Sin conexión', span: 'Instalable en tu equipo'},
      ],
      s9Cta: 'Pruébalo gratis hoy',
      poster: {
        eyebrow: 'Finanzas personales sin accesos bancarios',
        titleHtml: 'Finanzas claras. <span class="grad">Privadas en tu equipo.</span>',
        sub: 'Planifica ciclos de pago reales, sobres, metas de ahorro y deudas sin contraseñas bancarias.',
        facts: [
          {b: '0', span: 'accesos bancarios'},
          {b: 'Solo local', span: 'por defecto'},
          {b: 'ES / EN', span: 'bilingüe'},
          {b: 'Sin conexión', span: 'instalable'},
        ],
        badge: 'Seis perfiles realistas · un clic cada uno',
        windowTitle: 'FinMentor · Inicio',
      },
      gallery: {
        slide1Eyebrow: 'Lanzamiento · 01',
        slide1Kicker: 'Finanzas personales sin accesos bancarios',
        slide1TitleHtml: 'Finanzas personales. <span class="grad">Privadas en tu equipo.</span>',
        slide1Sub: 'Planifica ciclos de pago reales, sobres, metas de ahorro y pago de deudas sin contraseñas bancarias.',
        slide1Note: 'Seis perfiles realistas. Matemática exacta. Sin registro.',
        slide1Win: 'FinMentor · Inicio',
        slide2Eyebrow: 'Ciclos reales · 02',
        slide2TitleHtml: 'Organiza tu presupuesto según <span class="grad">cómo te pagan.</span>',
        slide2Sub: 'Quincenal, bisemanal o mensual. Sobres por categoría, metas de ahorro y transporte mixto en una vista clara.',
        slide2Cards: [
          {num: '1', title: 'Ciclos de pago reales', text: 'Quincenal, bisemanal (26 pagos al año) o mensual (12 o 14 pagos al año) con monedas regionales.'},
          {num: '2', accent: 'mint', title: 'Sobres por categoría', text: 'Vivienda y servicios <strong>$540 / $560</strong>, supermercado <strong>$210 / $230</strong>, transporte esencial <strong>$42 / $60</strong>, gustos <strong>$65 / $80</strong>.'},
          {num: '3', accent: 'amber', title: 'Metas de ahorro', text: 'Fondo de emergencia <strong>$600 / $1,500</strong> y viaje de vacaciones <strong>$250 / $600</strong>, actualizados en su lugar.'},
          {accent: 'mint', title: 'Transporte mixto incluido', text: 'Transporte público y gasolina ocasional en <strong>$42.00</strong> de <strong>$60.00</strong>. Viajes por aplicación aparte.'},
        ],
        slide3Eyebrow: 'Radiografía de deudas · 03',
        slide3TitleHtml: 'Mira el <span class="grad">costo real de tu deuda</span> antes de elegir.',
        slide3Sub: 'Compara pagos mínimos, Avalancha y Bola de nieve con matemática exacta y curvas honestas.',
        slide3ToggleA: 'Avalancha (interés más alto)',
        slide3ToggleB: 'Bola de nieve (menor saldo)',
        slide3Cards: [
          {num: '1', title: 'Dos estrategias claras', text: 'Avalancha ataca primero la tasa de interés más alta. Bola de nieve liquida primero el saldo menor.'},
          {num: '2', accent: 'mint', title: 'Cálculo exacto', text: 'Los mínimos cuestan <strong>$1,955</strong> en 53 meses. Sumar <strong>$100 al mes</strong> ahorra <strong>$1,308</strong> y termina en 19 meses.'},
          {num: '3', accent: 'amber', title: 'Comparación honesta', text: 'Avalancha ahorra <strong>$17.51 más</strong> que Bola de nieve en este perfil, con alertas de 360 meses si un saldo no se liquida.'},
        ],
        slide3Pills: ['Cálculo exacto', 'Sin gráficos opacos'],
        slide4Eyebrow: 'Importación privada · 04',
        slide4TitleHtml: 'Trae tu hoja de cálculo. <span class="grad">Deja los números de cuenta fuera.</span>',
        slide4Sub: 'La lectura local corre en tu navegador con vista previa de columnas y ocultamiento automático de tarjetas y cuentas.',
        slide4Cards: [
          {num: '1', title: 'Datos protegidos antes de importar', text: 'Las filas muestran <strong>[TARJETA] 8842</strong>, nunca el número completo de cuenta.'},
          {title: 'Lectura local', text: 'El archivo original se descarta de inmediato. No se sube nada para leer tu estado de cuenta.'},
          {title: 'Vista previa de columnas', text: 'Alinea fecha, descripción, monto, cuenta y columnas opcionales de cargo, abono o tipo antes de confirmar.'},
          {title: 'Tu propio formato', text: 'Pega una tabla o sube una hoja local y revisa las filas de ejemplo antes de guardar.'},
        ],
        slide4Pills: ['Lectura local', 'Datos ocultos'],
        slide5Eyebrow: 'Tutor contextual y notas · 05',
        slide5TitleHtml: 'Ayuda en lenguaje claro que <span class="grad">nunca inventa los números.</span>',
        slide5Sub: 'Las sugerencias siguen tu ciclo real de pago. Tus notas y planes se buscan en tu propio equipo.',
        slide5Win: 'Panel del Tutor · Resumen',
        slide5Caption: 'Sin envíos automáticos. Tú decides cuándo preguntar.',
        slide5QuoteLabel: 'Sugerencia en Resumen · EE. UU. · bisemanal',
        slide5MiniCards: [
          {b: 'Notas y planes', span: 'Busca, fija, edita, copia y descarga cuando quieras.'},
          {b: '26 pagos al año', span: 'El contexto usa tu pago bisemanal real de 26 pagos al año.'},
          {b: 'ES / EN', span: 'Idioma independiente del espacio de trabajo en español o inglés.'},
          {b: 'Cálculo exacto', span: 'El Tutor explica conceptos; código probado hace las cuentas.'},
        ],
        slide6Eyebrow: 'Privacidad y tus datos · 06',
        slide6TitleHtml: 'Privado por defecto, <span class="grad">sin sellos falsos.</span>',
        slide6Sub: 'El modo Solo local bloquea la nube e IA en línea. Cada interruptor corre directo en tu equipo.',
        slide6Cards: [
          {num: '1', title: 'Solo local por defecto', text: 'Mantén todo en este equipo. Bloquea nube e IA en línea sin enviar tus datos.'},
          {title: 'Cero accesos bancarios', text: 'FinMentor nunca pide usuarios ni contraseñas bancarias. Empieza con un perfil de ejemplo o tus números.'},
          {title: 'Copias y restauración local', text: 'Descarga o restaura una copia de seguridad en tu dispositivo con verificaciones en el navegador.'},
          {title: 'Honesto por diseño', text: 'Sin sellos inventados ni promesas vacías. Simulaciones educativas, no asesoría financiera regulada.'},
        ],
        slide6Pills: ['0 accesos bancarios', 'Copias locales', 'ES / EN'],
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
  // Official Ritmo Compartido bridge mark on a 64x64 viewBox.
  const dash = draw ? `class="arch-draw" id="${id}-arch"` : '';
  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" fill="none" overflow="visible" aria-hidden="true">
    <path ${dash} d="M10 37 C16 22 24 22 32 37" stroke="#56D4C3" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
    <path ${dash} d="M32 37 C40 22 48 22 54 37" stroke="#56D4C3" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="10" cy="37" r="3.6" fill="#FF8176"/>
    <circle cx="54" cy="37" r="3.6" fill="#FF8176"/>
  </svg>`;
}
