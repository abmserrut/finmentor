import React, {useEffect, useState} from 'react';
import {
  AlertOctagon,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Lock,
  MessageSquareText,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type {
  AppState,
  DebtAccount,
  LanguageCode,
  LocalizedText,
  WorkspaceTab,
} from '../types/finance';
import {
  computeBudgetSummary,
  computeInvestmentLadder,
  computeWhatIfProjection,
  getDefaultBudgetPeriod,
  simulateDebtPayoff,
} from '../services/financeService';
import {
  REGION_CONFIGS,
  formatCurrency,
  getDebtDisplayLabel,
  type RegionalAlternative,
} from '../services/i18nService';

interface SimulatorEmpowermentViewProps {
  state: AppState;
  onAddDebt: (debt: DebtAccount) => void;
  onDeleteDebt: (id: string) => void;
  onNavigate: (tab: WorkspaceTab) => void;
  onAskTutor: (prompt: string) => void;
}

type LadderStageNumber = 1 | 2 | 3 | 4;
type LadderActionTarget = WorkspaceTab | 'debt';

interface LadderAction {
  target: LadderActionTarget;
  label: string;
}

interface AlternativeDetailCopy {
  bestFor: LocalizedText;
  riskLiquidity: LocalizedText;
  whatToVerify: LocalizedText;
}

const ALTERNATIVE_DETAILS: Record<RegionalAlternative['category'], AlternativeDetailCopy> = {
  checking_zero: {
    bestFor: {
      es: 'Gastos del día a día y del mes en curso, no ahorro a largo plazo.',
      en: 'Everyday bills and this month’s spending, not long-term savings.',
    },
    riskLiquidity: {
      es: 'Muy líquido y con bajo riesgo de perder el saldo, pero la inflación reduce el poder de compra.',
      en: 'Very liquid and low risk of losing the balance, but inflation erodes purchasing power.',
    },
    whatToVerify: {
      es: 'Revisa comisiones mensuales, requisitos de saldo y si los depósitos están asegurados.',
      en: 'Check monthly maintenance fees, balance requirements, and whether deposits are insured.',
    },
  },
  high_yield: {
    bestFor: {
      es: 'Fondo de emergencia y metas que podrías necesitar en 1 a 3 años.',
      en: 'Emergency fund and goals you may need in 1 to 3 years.',
    },
    riskLiquidity: {
      es: 'Acceso rápido y riesgo bajo cuando la institución está regulada y los depósitos están asegurados.',
      en: 'Fast access and low risk when the institution is regulated and deposits are insured.',
    },
    whatToVerify: {
      es: 'Confirma el límite del seguro de depósito, los retiros y las reglas de saldo mínimo.',
      en: 'Confirm the deposit insurance limit, withdrawal rules, and minimum balance requirements.',
    },
  },
  sovereign_bonds: {
    bestFor: {
      es: 'Reserva de impuestos y dinero que no tocarás en 3 a 24 meses.',
      en: 'Tax reserves and money you will not touch for 3 to 24 months.',
    },
    riskLiquidity: {
      es: 'Bajo riesgo de crédito si lo mantienes hasta el vencimiento; vender antes puede perder valor y las tasas cambian con el mercado.',
      en: 'Low credit risk if held to maturity; selling early can lose value and rates move with the market.',
    },
    whatToVerify: {
      es: 'Confirma la fecha de vencimiento, cómo vender antes y los costos oficiales de compra.',
      en: 'Confirm the maturity date, how to sell early, and official purchase costs.',
    },
  },
  index_etf: {
    bestFor: {
      es: 'Metas a 5 años o más, después de tener estables los pasos 1 a 3.',
      en: 'Long-term goals of 5 years or more, after steps 1 to 3 are steady.',
    },
    riskLiquidity: {
      es: 'Alta volatilidad a corto plazo; las acciones pueden caer 20% a 50% en años malos, aunque son fáciles de vender.',
      en: 'High short-term volatility; shares can fall 20% to 50% in bad years, though they are easy to sell.',
    },
    whatToVerify: {
      es: 'Compara la comisión anual, el índice que replica y si el proveedor está registrado localmente.',
      en: 'Compare annual fees, the index tracked, and whether the provider is registered locally.',
    },
  },
  btc_satellite: {
    bestFor: {
      es: 'Solo una porción educativa opcional, nunca el fondo de emergencia ni dinero que necesites pronto.',
      en: 'Optional educational slice only, never emergency cash or money you need soon.',
    },
    riskLiquidity: {
      es: 'Volatilidad muy alta y caídas posibles del 50% o más; el valor puede moverse rápido cada día.',
      en: 'Very high volatility and possible 50% or larger drops; value can swing fast every day.',
    },
    whatToVerify: {
      es: 'Verifica el intercambio o custodio, las reglas de retiro, las comisiones y los impuestos locales antes de comprar.',
      en: 'Verify the exchange or custodian, withdrawal rules, fees, and local taxes before buying.',
    },
  },
};

const withPeriod = (text: string) => (/[.!?]$/.test(text) ? text : `${text}.`);

function buildAlternativePrompt(
  alt: RegionalAlternative,
  regionShortLabel: LocalizedText,
  lang: LanguageCode,
): string {
  return lang === 'es'
    ? `Ayúdame a entender esta opción en ${regionShortLabel.es}: ${alt.name.es}. Rendimiento típico: ${alt.typicalYield.es}. Quiero saber para qué sirve, sus riesgos y qué debo verificar antes de usarla.`
    : `Help me understand this option in ${regionShortLabel.en}: ${alt.name.en}. Typical benchmark: ${alt.typicalYield.en}. I want to know what it is best for, its risks, and what I should verify before using it.`;
}

export const SimulatorEmpowermentView: React.FC<SimulatorEmpowermentViewProps> = ({
  state,
  onAddDebt,
  onDeleteDebt,
  onNavigate,
  onAskTutor,
}) => {
  const {profile, transactions, debts, subscriptions} = state;
  const lang = profile.language;
  const curr = profile.currency;
  const regionCfg = REGION_CONFIGS[profile.region];

  const summary = computeBudgetSummary(
    profile,
    transactions,
    subscriptions,
    getDefaultBudgetPeriod(transactions),
  );
  const ladder = computeInvestmentLadder(profile, debts, summary.essentialsTotal, 200);

  // What-If Simulator Controls
  const [extraMonthly, setExtraMonthly] = useState(curr === 'MXN' ? 1200 : 80);
  const [leakCutPct, setLeakCutPct] = useState(50);
  const [yearsHorizon, setYearsHorizon] = useState(10);

  const whatIf = computeWhatIfProjection(
    profile.liquidSavings,
    Math.max(0, summary.netMonthlyCashflow),
    extraMonthly,
    summary.microLeaks,
    leakCutPct,
    0,
    yearsHorizon,
    6.5,
  );

  // Debt X-Ray Controls
  const [simulatorView, setSimulatorView] = useState<'everyday' | 'investing'>('everyday');
  const [debtStrategy, setDebtStrategy] = useState<'avalanche' | 'snowball'>('avalanche');
  const [extraDebtPayment, setExtraDebtPayment] = useState(curr === 'MXN' ? 1500 : 100);
  const [newDebtLabel, setNewDebtLabel] = useState('');
  const [newDebtCat, setNewDebtCat] = useState<DebtAccount['category']>('credit_card');
  const [newDebtBal, setNewDebtBal] = useState('');
  const [newDebtApr, setNewDebtApr] = useState('24');
  const [newDebtMin, setNewDebtMin] = useState('60');
  const [selectedStage, setSelectedStage] = useState<LadderStageNumber>(ladder.currentStage);
  const [expandedAlternative, setExpandedAlternative] = useState<string | null>(null);
  const [debtFocusRequest, setDebtFocusRequest] = useState(0);

  useEffect(() => {
    if (debtFocusRequest === 0) return;
    const heading = document.getElementById('debt-checkup-heading');
    if (!heading) return;
    heading.scrollIntoView({behavior: 'smooth', block: 'start'});
    heading.focus({preventScroll: true});
  }, [debtFocusRequest, simulatorView]);

  const avalancheRes = simulateDebtPayoff(debts, extraDebtPayment, 'avalanche');
  const snowballRes = simulateDebtPayoff(debts, extraDebtPayment, 'snowball');
  const activeDebtRes = debtStrategy === 'avalanche' ? avalancheRes : snowballRes;
  const capScenarios = [
    {
      id: 'baseline',
      label: lang === 'es' ? 'Pagando solo mínimos' : 'Minimum payments',
      reached: avalancheRes.baselineMaxMonthsReached,
      unpaid: avalancheRes.baselineUnpaidBalanceAtCap,
    },
    {
      id: 'snowball',
      label: lang === 'es' ? 'Bola de nieve' : 'Snowball',
      reached: snowballRes.maxMonthsReached,
      unpaid: snowballRes.unpaidBalanceAtCap,
    },
    {
      id: 'avalanche',
      label: lang === 'es' ? 'Avalancha' : 'Avalanche',
      reached: avalancheRes.maxMonthsReached,
      unpaid: avalancheRes.unpaidBalanceAtCap,
    },
  ].filter((scenario) => scenario.reached);

  const handleAddDebt = (e: React.FormEvent) => {
    e.preventDefault();
    const bal = Number.parseFloat(newDebtBal);
    const apr = Number.parseFloat(newDebtApr);
    const min = Number.parseFloat(newDebtMin);
    if (!newDebtLabel.trim() || !Number.isFinite(bal) || bal <= 0) return;

    onAddDebt({
      id: `debt_${Date.now()}`,
      label: newDebtLabel.trim(),
      category: newDebtCat,
      balance: bal,
      apr: Number.isFinite(apr) ? Math.max(0, apr) : 0,
      minPayment: Number.isFinite(min) && min > 0 ? min : Math.max(25, Math.round(bal * 0.03)),
    });
    setNewDebtLabel('');
    setNewDebtBal('');
  };

  // SVG Chart helper for What-If
  const maxVal = Math.max(1, whatIf.finalOptimized);
  const svgW = 520;
  const svgH = 170;
  const toPoint = (idx: number, total: number, val: number) => {
    const x = 16 + (idx / Math.max(1, total - 1)) * (svgW - 32);
    const y = svgH - 20 - (val / maxVal) * (svgH - 40);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  };
  const optPolyline = whatIf.series
    .map((p, i) => toPoint(i, whatIf.series.length, p.optimized))
    .join(' ');
  const basePolyline = whatIf.series
    .map((p, i) => toPoint(i, whatIf.series.length, p.baseline))
    .join(' ');

  // SVG Chart helper for Debt Payoff Curve
  const debtTimeline = activeDebtRes.timeline;
  const maxDebtBal = Math.max(
    1,
    debtTimeline[0]?.baselineBalance ?? 1,
    debtTimeline[0]?.remainingBalance ?? 1,
  );
  const debtPt = (idx: number, total: number, val: number) => {
    const x = 16 + (idx / Math.max(1, total - 1)) * (svgW - 32);
    const y = 120 - 16 - (val / maxDebtBal) * (120 - 30);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  };
  const debtBaseLine = debtTimeline
    .map((p, i) => debtPt(i, debtTimeline.length, p.baselineBalance))
    .join(' ');
  const debtAccelLine = debtTimeline
    .map((p, i) => debtPt(i, debtTimeline.length, p.remainingBalance))
    .join(' ');
  const strategyDiff = Math.max(0, snowballRes.totalInterestPaid - avalancheRes.totalInterestPaid);
  const hasDebtComparison = debts.length > 0 && activeDebtRes.baselineMonths > 0;

  const perMonthSuffix = lang === 'es' ? '/mes' : '/mo';
  const yearsUnit = lang === 'es' ? 'años' : 'years';

  const essentialsRecorded = summary.essentialsTotal > 0;
  const savingsRecorded = profile.liquidSavings > 0;
  const stage4Inactive = ladder.btcSatelliteMaxAmount <= 0;

  const stageTitles: Record<LadderStageNumber, string> = {
    1: lang === 'es' ? 'Paso 1: 1 mes de respaldo + deuda cara' : 'Step 1: 1-month buffer & costly debt',
    2: lang === 'es' ? 'Paso 2: Fondo de 3 a 6 meses' : 'Step 2: 3 to 6 month emergency fund',
    3: lang === 'es' ? 'Paso 3: Fondos indexados de bajo costo' : 'Step 3: Low-fee broad index funds',
    4: lang === 'es' ? 'Paso 4: Porción opcional (1% a 5%)' : 'Step 4: Optional slice (1% to 5% cap)',
  };

  const stageSummaries: Record<LadderStageNumber, string> = {
    1:
      lang === 'es'
        ? 'Baja primero tarjetas sobre 12% de interés anual antes de invertir con riesgo.'
        : 'Pay down debt above 12% yearly interest first. No safe option beats 24% interest.',
    2:
      lang === 'es'
        ? 'Cuenta de ahorro remunerada, cooperativa o bonos del Estado disponibles.'
        : 'High-yield savings or government bills without stock-market swings.',
    3:
      lang === 'es'
        ? `0.05% vs. 2% de comisión bancaria ahorra ${formatCurrency(ladder.feeDragSaved20Yr, curr, true)} en 20 años.`
        : `0.05% vs. 2% bank fee saves ${formatCurrency(ladder.feeDragSaved20Yr, curr, true)} over 20 years.`,
    4: stage4Inactive
      ? lang === 'es'
        ? 'Aún no aplica: completa primero los pasos 1 a 3.'
        : 'Not active yet: build steps 1 to 3 first.'
      : lang === 'es'
        ? `Prueba de caída del 50% en Bitcoin: tope ${formatCurrency(ladder.btcSatelliteMaxAmount, curr, true)} (podría perder ${formatCurrency(ladder.btcStressTestLoss50Pct, curr, true)} en una caída).`
        : `Bitcoin 50% drop check: 5% cap = ${formatCurrency(ladder.btcSatelliteMaxAmount, curr, true)} (could lose ${formatCurrency(ladder.btcStressTestLoss50Pct, curr, true)} in a 50% drop).`,
  };

  const stagePurposes: Record<LadderStageNumber, string> = {
    1:
      lang === 'es'
        ? 'Proteger primero tu vida básica: un colchón inicial de 1 mes de gastos esenciales y cero deuda cara antes de asumir riesgo de inversión.'
        : 'Protect your basic life first: a starter cushion for 1 month of essentials and no costly debt before taking investing risk.',
    2:
      lang === 'es'
        ? 'Ampliar tu fondo de emergencia hasta cubrir de 3 a 6 meses de gastos esenciales en un lugar seguro y disponible.'
        : 'Grow your emergency fund to cover 3 to 6 months of essential expenses in a safe, accessible place.',
    3:
      lang === 'es'
        ? 'Con dinero que no necesitarás en 5 años o más, aprender cómo los fondos indexados amplios de bajo costo reducen comisiones.'
        : 'With money you will not need for 5 years or more, learn how low-cost broad index funds reduce fees.',
    4:
      lang === 'es'
        ? 'Revisión educativa opcional: si consideras una porción muy pequeña en Bitcoin, limítala al 1% a 5% de tu ahorro y simula una caída del 50%.'
        : 'Optional educational check: if you consider a very small Bitcoin slice, cap it at 1% to 5% of savings and simulate a 50% drop.',
  };

  const essentialsStatus = essentialsRecorded
    ? `${formatCurrency(summary.essentialsTotal, curr)}${perMonthSuffix}`
    : lang === 'es'
      ? 'Faltan: agrega vivienda, supermercado y transporte esencial.'
      : 'Missing: add housing, groceries, and essential transport.';

  const savingsStatus = !savingsRecorded
    ? lang === 'es'
      ? `${formatCurrency(0, curr)} ahorrado. Aún no hay respaldo registrado.`
      : `${formatCurrency(0, curr)} saved. No buffer recorded yet.`
    : ladder.emergencyMonths === null
      ? lang === 'es'
        ? `${formatCurrency(profile.liquidSavings, curr)} ahorrados. Agrega esenciales para medir meses cubiertos.`
        : `${formatCurrency(profile.liquidSavings, curr)} saved. Add essentials to measure months covered.`
      : lang === 'es'
        ? `${formatCurrency(profile.liquidSavings, curr)} ahorrados = ${ladder.emergencyMonths.toFixed(1)} meses cubiertos.`
        : `${formatCurrency(profile.liquidSavings, curr)} saved = ${ladder.emergencyMonths.toFixed(1)} months covered.`;

  const debtStatus =
    ladder.highInterestDebtTotal > 0
      ? lang === 'es'
        ? `${formatCurrency(ladder.highInterestDebtTotal, curr)} en deuda con 12%+ de interés anual.`
        : `${formatCurrency(ladder.highInterestDebtTotal, curr)} in debt at 12%+ annual interest.`
      : lang === 'es'
        ? `${formatCurrency(0, curr)} en deuda con 12%+ de interés anual.`
        : `${formatCurrency(0, curr)} in debt at 12%+ annual interest.`;

  const debtAction: LadderAction = {
    target: 'debt',
    label: lang === 'es' ? 'Revisar deuda cara' : 'Review costly debt',
  };
  const ledgerAction: LadderAction = {
    target: 'ledger',
    label: lang === 'es' ? 'Abrir Movimientos' : 'Open Activity',
  };
  const overviewAction: LadderAction = {
    target: 'overview',
    label: lang === 'es' ? 'Abrir Mi plan' : 'Open My plan',
  };
  const teacherAction: LadderAction = {
    target: 'teacher',
    label: lang === 'es' ? 'Consultar al Tutor' : 'Ask the Tutor',
  };

  const getFoundationAction = (): LadderAction => {
    if (ladder.highInterestDebtTotal >= 50) return debtAction;
    if (!essentialsRecorded) return ledgerAction;
    if (!savingsRecorded) return overviewAction;
    return overviewAction;
  };

  const getStageAction = (stage: LadderStageNumber): LadderAction => {
    if (stage === 1) {
      if (ladder.highInterestDebtTotal >= 50) return debtAction;
      if (!essentialsRecorded) return ledgerAction;
      return overviewAction;
    }
    if (stage === 2) {
      if (
        ladder.highInterestDebtTotal >= 50 ||
        !essentialsRecorded ||
        ladder.emergencyMonths === null ||
        ladder.emergencyMonths < 1
      ) {
        return getFoundationAction();
      }
      return overviewAction;
    }
    if (stage === 3) {
      if (profile.mode === 'launchpad') return overviewAction;
      if (!ladder.stages[2]?.unlocked) return getFoundationAction();
      return teacherAction;
    }
    if (stage4Inactive || profile.mode === 'senior') return getFoundationAction();
    if (!ladder.stages[3]?.unlocked) return getFoundationAction();
    return teacherAction;
  };

  const getStageStatus = (stage: LadderStageNumber): string => {
    const months = ladder.emergencyMonths;
    if (stage === 1) {
      if (ladder.highInterestDebtTotal >= 50) {
        return lang === 'es'
          ? `Baja primero la deuda cara de ${formatCurrency(ladder.highInterestDebtTotal, curr)} al 12% o más antes de invertir con riesgo.`
          : `Pay down the ${formatCurrency(ladder.highInterestDebtTotal, curr)} in high-interest debt at 12% or more before taking investing risk.`;
      }
      if (!essentialsRecorded) {
        return lang === 'es'
          ? 'Faltan tus gastos esenciales para medir el colchón de 1 mes.'
          : 'Your essential expenses are missing, so the 1-month buffer cannot be measured yet.';
      }
      if (!savingsRecorded) {
        return lang === 'es'
          ? `Tu ahorro registrado es ${formatCurrency(0, curr)}. Empieza con una meta pequeña en Mi plan.`
          : `Your recorded savings are ${formatCurrency(0, curr)}. Start with a small goal in My plan.`;
      }
      if (months !== null && months < 1) {
        return lang === 'es'
          ? `Cubres ${months.toFixed(1)} de 1 mes de esenciales. Sigue apartando poco a poco.`
          : `You cover ${months.toFixed(1)} of 1 month of essentials. Keep setting aside a little at a time.`;
      }
      return lang === 'es'
        ? 'Paso 1 listo: cubres al menos 1 mes de esenciales y no tienes deuda cara pendiente.'
        : 'Step 1 ready: you cover at least 1 month of essentials and have no high-interest debt pending.';
    }
    if (stage === 2) {
      if (
        ladder.highInterestDebtTotal >= 50 ||
        !essentialsRecorded ||
        months === null ||
        months < 1
      ) {
        return lang === 'es'
          ? 'Primero completa el Paso 1: colchón de 1 mes y deuda cara bajo control.'
          : 'First complete Step 1: a 1-month buffer and high-interest debt under control.';
      }
      if (months < 3) {
        return lang === 'es'
          ? `Cubres ${months.toFixed(1)} de 3 meses. Sigue sumando a tu fondo de emergencia.`
          : `You cover ${months.toFixed(1)} of 3 months. Keep adding to your emergency fund.`;
      }
      if (months < 6) {
        return lang === 'es'
          ? `Cubres ${months.toFixed(1)} meses. Ya cumpliste los 3 meses mínimos; llegar a 6 suma más calma.`
          : `You cover ${months.toFixed(1)} months. You met the 3-month minimum; reaching 6 adds more calm.`;
      }
      return lang === 'es'
        ? `Cubres ${months.toFixed(1)} meses de esenciales, dentro del rango de 3 a 6 meses.`
        : `You cover ${months.toFixed(1)} months of essentials, within the 3 to 6 month range.`;
    }
    if (stage === 3) {
      if (profile.mode === 'launchpad') {
        return lang === 'es'
          ? 'El Paso 3 está en pausa en el perfil de reinicio hasta estabilizar ingresos y los pasos 1 y 2.'
          : 'Step 3 is paused for the fresh-start profile until income and Steps 1 and 2 are steady.';
      }
      if (!ladder.stages[2]?.unlocked) {
        return lang === 'es'
          ? 'Primero completa los pasos 1 y 2: 3 meses de fondo de emergencia y deuda cara bajo control.'
          : 'First complete Steps 1 and 2: a 3-month emergency fund and high-interest debt under control.';
      }
      return lang === 'es'
        ? 'Pasos 1 y 2 listos. Con dinero que no usarás en 5 años o más, compara fondos indexados amplios de bajo costo.'
        : 'Steps 1 and 2 ready. With money you will not need for 5 years or more, compare low-cost broad index funds.';
    }
    if (stage4Inactive) {
      return lang === 'es'
        ? 'Aún no aplica: completa primero los pasos 1 a 3.'
        : 'Not active yet: build steps 1 to 3 first.';
    }
    if (profile.mode === 'senior') {
      return lang === 'es'
        ? 'En perfiles de cuidado de ahorros, esta porción opcional no es una prioridad.'
        : 'For capital-preservation profiles, this optional slice is not a priority.';
    }
    if (!ladder.stages[3]?.unlocked) {
      return lang === 'es'
        ? 'Completa primero los pasos 1 a 3 y un colchón de 6 meses antes de considerar esta porción opcional.'
        : 'First complete Steps 1 to 3 and a 6-month cushion before considering this optional slice.';
    }
    return lang === 'es'
      ? `Con un tope educativo del 5% (${formatCurrency(ladder.btcSatelliteMaxAmount, curr)}), una caída del 50% sería ${formatCurrency(ladder.btcStressTestLoss50Pct, curr)}.`
      : `With an educational 5% cap (${formatCurrency(ladder.btcSatelliteMaxAmount, curr)}), a 50% drop would be ${formatCurrency(ladder.btcStressTestLoss50Pct, curr)}.`;
  };

  const selectedStageData = ladder.stages.find((stage) => stage.stage === selectedStage);
  const selectedStageAction = getStageAction(selectedStage);
  const selectedStageStatus = getStageStatus(selectedStage);

  const handleLadderAction = (action: LadderAction) => {
    if (action.target === 'debt') {
      setSimulatorView('everyday');
      setDebtFocusRequest((request) => request + 1);
      return;
    }
    onNavigate(action.target);
  };

  return (
    <div className="space-y-6">
      <div
        role="tablist"
        aria-label={lang === 'es' ? 'Vista del simulador' : 'Simulator view'}
        className="grid grid-cols-2 gap-1 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1"
      >
        {(
          [
            {
              id: 'everyday' as const,
              label: lang === 'es' ? 'Plan cotidiano' : 'Everyday plan',
            },
            {
              id: 'investing' as const,
              label: lang === 'es' ? 'Inversión avanzada' : 'Advanced investing',
            },
          ]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`simulator-tab-${tab.id}`}
            aria-selected={simulatorView === tab.id}
            aria-controls={`simulator-panel-${tab.id}`}
            onClick={() => setSimulatorView(tab.id)}
            className={`min-h-[44px] rounded-xl px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)] ${
              simulatorView === tab.id
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {simulatorView === 'everyday' && (
      <div
        id="simulator-panel-everyday"
        role="tabpanel"
        aria-labelledby="simulator-tab-everyday"
        className="space-y-6"
      >
      {/* 1. Real-Time What-If Simulator */}
      <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-xl font-bold">
              {lang === 'es' ? 'Simulador "Qué pasa si" en tiempo real' : 'Real-time "what-if" simulator'}
            </h1>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              {lang === 'es'
                ? 'Ajusta ahorro extra, recorte de gastos pequeños y suscripciones pausadas para ver cuánto puedes acumular.'
                : 'Adjust extra savings, small spending cuts, and paused subscriptions to see how your savings grow.'}
            </p>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-xs text-[var(--text-muted)]">
              {lang === 'es' ? `Impulso extra en ${yearsHorizon} años` : `Extra boost in ${yearsHorizon} years`}
            </p>
            <p className="font-mono text-2xl font-bold tabular-nums text-[var(--accent-emerald)]">
              +{formatCurrency(whatIf.totalBoost, curr, true)}
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <div>
              <div className="flex justify-between text-xs">
                <label htmlFor="sim-extra" className="font-medium">
                  {lang === 'es' ? 'Ahorro mensual extra' : 'Extra monthly savings'}
                </label>
                <span className="font-mono font-semibold tabular-nums">
                  {formatCurrency(extraMonthly, curr, true)}
                  {perMonthSuffix}
                </span>
              </div>
              <input
                id="sim-extra"
                type="range"
                min={0}
                max={curr === 'MXN' ? 10000 : 600}
                step={curr === 'MXN' ? 250 : 10}
                value={extraMonthly}
                onChange={(e) => setExtraMonthly(Number(e.target.value))}
                className={`mt-1.5 w-full ${extraMonthly===0?"accent-[var(--fm-cautela)]":extraMonthly>=(curr==="MXN"?3000:180)?"accent-[var(--fm-positivo)]":"accent-[var(--fm-accion)]"}`}
              />
            </div>

            <div>
              <div className="flex justify-between text-xs">
                <label htmlFor="sim-leaks" className="font-medium">
                  {lang === 'es' ? 'Recorte de gastos pequeños' : 'Small spending reduction'}
                </label>
                <span className="font-mono font-semibold tabular-nums">{leakCutPct}%</span>
              </div>
              <input
                id="sim-leaks"
                type="range"
                min={0}
                max={100}
                step={10}
                value={leakCutPct}
                onChange={(e) => setLeakCutPct(Number(e.target.value))}
                className={`mt-1.5 w-full ${leakCutPct<=20?"accent-[var(--fm-deuda)]":leakCutPct>=60?"accent-[var(--fm-positivo)]":"accent-[var(--fm-cautela)]"}`}
              />
            </div>

            <div>
              <div className="flex justify-between text-xs">
                <label htmlFor="sim-years" className="font-medium">
                  {lang === 'es' ? 'Plazo de tiempo' : 'Time horizon'}
                </label>
                <span className="font-mono font-semibold tabular-nums">
                  {yearsHorizon} {yearsUnit}
                </span>
              </div>
              <input
                id="sim-years"
                type="range"
                min={3}
                max={25}
                step={1}
                value={yearsHorizon}
                onChange={(e) => setYearsHorizon(Number(e.target.value))}
                className={`mt-1.5 w-full ${yearsHorizon<7?"accent-[var(--fm-cautela)]":yearsHorizon>=15?"accent-[var(--fm-positivo)]":"accent-[var(--fm-accion)]"}`}
              />
            </div>

            {summary.pausedSubscriptionsMonthly > 0 && (
              <p className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-secondary)]">
                {lang === 'es'
                  ? `Suscripciones pausadas (${formatCurrency(summary.pausedSubscriptionsMonthly, curr)}/mes) ya están reflejadas en tu dinero disponible.`
                  : `Paused subscriptions (${formatCurrency(summary.pausedSubscriptionsMonthly, curr)}/mo) are already reflected in your available cashflow.`}
              </p>
            )}
          </div>

          {/* Crisp SVG Chart */}
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 lg:col-span-7">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[var(--text-secondary)]">
                {lang === 'es' ? 'Ruta actual:' : 'Current path:'}{' '}
                <strong className="font-mono tabular-nums">
                  {formatCurrency(whatIf.finalBaseline, curr, true)}
                </strong>
              </span>
              <span className="text-[var(--accent-emerald)]">
                {lang === 'es' ? 'Ruta mejorada:' : 'Improved path:'}{' '}
                <strong className="font-mono tabular-nums">
                  {formatCurrency(whatIf.finalOptimized, curr, true)}
                </strong>
              </span>
            </div>

            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="h-44 w-full"
              role="img"
              aria-describedby="what-if-chart-summary"
              aria-label={
                lang === 'es'
                  ? 'Gráfico comparativo de proyección de ahorro'
                  : 'What-if savings projection comparison chart'
              }
            >
              <line x1="16" y1={svgH - 20} x2={svgW - 16} y2={svgH - 20} stroke="currentColor" strokeOpacity="0.15" />
              <polyline
                fill="none"
                stroke="#8b928c"
                strokeWidth="2.5"
                strokeDasharray="5 5"
                points={basePolyline}
              />
              <polyline
                fill="none"
                stroke="var(--fm-accion)"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={optPolyline}
              />
            </svg>
            <p id="what-if-chart-summary" className="sr-only">
              {lang === 'es'
                ? `Ruta actual final: ${formatCurrency(whatIf.finalBaseline, curr)}. Ruta mejorada final: ${formatCurrency(whatIf.finalOptimized, curr)}.`
                : `Current final path: ${formatCurrency(whatIf.finalBaseline, curr)}. Improved final path: ${formatCurrency(whatIf.finalOptimized, curr)}.`}
            </p>
          </div>
        </div>
      </section>

      {/* 2. Real Debt X-Ray & Hidden Interest */}
      <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2
              id="debt-checkup-heading"
              tabIndex={-1}
              className="scroll-mt-24 font-display text-lg font-semibold focus:outline-none"
            >
              {lang === 'es'
                ? 'Radiografía de deudas e intereses'
                : 'Debt checkup & hidden interest'}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              {lang === 'es'
                ? 'Compara cuánto pagas al banco con el mínimo frente a Avalancha (interés más alto) o Bola de nieve (saldo más pequeño).'
                : 'Compare total interest paid on minimums versus Avalanche (highest rate) or Snowball (smallest balance).'}
            </p>
          </div>

          <div className="inline-flex rounded-lg bg-[var(--bg-subtle)] p-1">
            <button
              type="button"
              onClick={() => setDebtStrategy('avalanche')}
              className={`min-h-[36px] rounded-md px-3 text-xs font-semibold transition-colors ${
                debtStrategy === 'avalanche'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              {lang === 'es' ? 'Avalancha (interés más alto)' : 'Avalanche (highest rate)'}
            </button>
            <button
              type="button"
              onClick={() => setDebtStrategy('snowball')}
              className={`min-h-[36px] rounded-md px-3 text-xs font-semibold transition-colors ${
                debtStrategy === 'snowball'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              {lang === 'es' ? 'Bola de nieve (menor saldo)' : 'Snowball (smallest balance)'}
            </button>
          </div>
        </div>

        {hasDebtComparison ? (
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
              <p className="text-xs text-[var(--text-muted)]">
                {lang === 'es' ? 'Intereses pagando solo mínimos' : 'Total interest on minimums'}
              </p>
              <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[var(--accent-terracotta)]">
                {formatCurrency(activeDebtRes.baselineInterest, curr, true)}
              </p>
              <p className="mt-0.5 font-mono text-xs tabular-nums text-[var(--text-secondary)]">
                {activeDebtRes.baselineMonths} {lang === 'es' ? 'meses' : 'months'}
              </p>
            </div>

            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
              <p className="text-xs text-[var(--text-muted)]">
                {lang === 'es' ? 'Intereses ahorrados con abono extra' : 'Interest saved with extra pay'}
              </p>
              <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[var(--accent-emerald)]">
                {formatCurrency(activeDebtRes.interestSaved, curr, true)}
              </p>
              <p className="mt-0.5 font-mono text-xs tabular-nums text-[var(--text-secondary)]">
                {activeDebtRes.monthsSaved > 0
                  ? `-${activeDebtRes.monthsSaved} ${lang === 'es' ? 'meses antes' : 'months earlier'}`
                  : lang === 'es'
                    ? 'Sin cambio en el plazo'
                    : 'No timeline change yet'}
              </p>
            </div>

            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
              <div className="flex justify-between text-xs">
                <label htmlFor="debt-extra-slider" className="text-[var(--text-muted)]">
                  {lang === 'es' ? 'Abono extra al mes' : 'Extra monthly payment'}
                </label>
                <span className="font-mono font-bold tabular-nums">
                  {formatCurrency(extraDebtPayment, curr, true)}
                </span>
              </div>
              <input
                id="debt-extra-slider"
                type="range"
                min={0}
                max={curr === 'MXN' ? 12000 : 800}
                step={curr === 'MXN' ? 250 : 20}
                value={extraDebtPayment}
                onChange={(e) => setExtraDebtPayment(Number(e.target.value))}
                className={`mt-3 w-full ${extraDebtPayment===0?"accent-[var(--fm-deuda)]":extraDebtPayment>=(curr==="MXN"?3000:200)?"accent-[var(--fm-positivo)]":"accent-[var(--fm-cautela)]"}`}
              />
              <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                {strategyDiff > 1
                  ? lang === 'es'
                    ? `Avalancha ahorra ${formatCurrency(strategyDiff, curr)} más que Bola de nieve.`
                    : `Avalanche saves ${formatCurrency(strategyDiff, curr)} more than Snowball.`
                  : debts.length <= 1
                    ? lang === 'es'
                      ? 'Avalancha y Bola de nieve usan el mismo orden con una sola deuda.'
                      : 'Avalanche and Snowball use the same order with a single debt.'
                    : lang === 'es'
                      ? 'Ambos métodos coinciden aquí porque tu deuda más cara también es la menor.'
                      : 'Both methods match here because your highest-rate debt is also the smallest.'}
              </p>
            </div>
          </div>
        ) : (
          <div className="mt-4 rounded-xl border border-dashed border-[var(--border-control)] bg-[var(--bg-canvas)] p-4">
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              {lang === 'es' ? 'Aún sin deudas para comparar' : 'No payoff comparison yet'}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
              {lang === 'es'
                ? 'Agrega una deuda abajo para comparar Avalancha y Bola de nieve.'
                : 'Add a debt below to compare Avalanche and Snowball.'}
            </p>
          </div>
        )}

        {capScenarios.length > 0 && (
          <div
            role="alert"
            className="mt-4 rounded-xl border-2 border-[var(--accent-terracotta)] bg-[var(--accent-terracotta-soft)] p-3 text-xs text-[var(--text-primary)]"
          >
            <p className="font-semibold text-[var(--accent-terracotta)]">
              {lang === 'es'
                ? 'La deuda no se liquida dentro del límite de 360 meses.'
                : 'The debt is not paid off within the 360-month limit.'}
            </p>
            <p className="mt-1 text-[var(--text-secondary)]">
              {lang === 'es'
                ? 'El saldo pendiente al mes 360 se muestra abajo; no significa que la deuda esté pagada.'
                : 'The unpaid balance at month 360 is shown below; reaching the cap does not mean the debt is paid.'}
            </p>
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              {capScenarios.map((scenario) => (
                <div
                  key={scenario.id}
                  className="min-w-0 rounded-lg border border-[var(--accent-terracotta)]/50 bg-[var(--bg-surface)] p-2.5"
                >
                  <span className="inline-flex max-w-full rounded-full bg-[var(--accent-terracotta)] px-2 py-1 text-[10px] font-bold text-white">
                    {lang === 'es'
                      ? 'A 360 meses sin liquidar'
                      : 'At 360-month cap without payoff'}
                  </span>
                  <p className="mt-1.5 font-medium text-[var(--text-primary)]">
                    {scenario.label}
                  </p>
                  <p className="mt-0.5 text-[var(--text-secondary)]">
                    {lang === 'es' ? 'Saldo pendiente:' : 'Unpaid balance:'}{' '}
                    <span className="font-mono font-semibold tabular-nums text-[var(--accent-terracotta)]">
                      {formatCurrency(scenario.unpaid, curr)}
                    </span>
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Debt Payoff Curve SVG */}
        {debts.length > 0 && debtTimeline.length > 1 && (
          <div className="mt-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-medium text-[var(--text-secondary)]">
                {lang === 'es' ? 'Bajada de tu deuda (saldo por mes)' : 'Debt payoff curve (balance by month)'}
              </span>
              <span className="font-mono text-[11px] tabular-nums text-[var(--accent-emerald)]">
                {activeDebtRes.maxMonthsReached
                  ? lang === 'es'
                    ? `Límite: ${activeDebtRes.monthsToPayoff} meses`
                    : `Limit: ${activeDebtRes.monthsToPayoff} months`
                  : lang === 'es'
                    ? `Libre de deuda en ${activeDebtRes.monthsToPayoff} meses`
                    : `Debt-free in ${activeDebtRes.monthsToPayoff} months`}
              </span>
            </div>
            <svg
              viewBox={`0 0 ${svgW} 120`}
              className="h-28 w-full"
              role="img"
              aria-describedby="debt-chart-summary"
              aria-label={
                lang === 'es'
                  ? 'Gráfico comparativo de pago de deuda'
                  : 'Debt payoff curve comparison chart'
              }
            >
              <line x1="16" y1="104" x2={svgW - 16} y2="104" stroke="currentColor" strokeOpacity="0.15" />
              <polyline
                fill="none"
                stroke="var(--fm-deuda)"
                strokeWidth="2"
                strokeDasharray="4 4"
                points={debtBaseLine}
              />
              <polyline
                fill="none"
                stroke="var(--fm-accion)"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={debtAccelLine}
              />
            </svg>
            <p id="debt-chart-summary" className="sr-only">
              {lang === 'es'
                ? `Pago de deuda estimado en ${activeDebtRes.monthsToPayoff} meses.`
                : `Debt payoff estimated in ${activeDebtRes.monthsToPayoff} months.`}
            </p>
          </div>
        )}

        {/* Debt list & quick add */}
        <div className="mt-5 grid gap-5 lg:grid-cols-12">
          <div className="space-y-2 lg:col-span-7">
            {debts.length === 0 ? (
              <p className="py-4 text-xs text-[var(--text-secondary)]">
                {lang === 'es'
                  ? 'No tienes deudas registradas. Agrega una tarjeta o préstamo para calcular cuánto puedes ahorrar.'
                  : 'No active debts recorded. Add a credit card or loan to see potential savings.'}
              </p>
            ) : (
              debts.map((d) => {
                const label = getDebtDisplayLabel(d, lang);
                const linkedPayments = transactions.filter(
                  (transaction) =>
                    transaction.category === 'debt_payment' &&
                    transaction.debtId === d.id,
                );
                const linkedPaymentTotal = linkedPayments.reduce(
                  (total, transaction) =>
                    total + (transaction.debtPaymentApplied ?? transaction.amount),
                  0,
                );
                return (
                  <div
                    key={d.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[var(--text-primary)]">{label}</p>
                      <p className="font-mono tabular-nums text-[var(--text-secondary)]">
                        {formatCurrency(d.balance, curr)} · {d.apr}%{' '}
                        {lang === 'es' ? 'interés anual' : 'annual interest'} ·{' '}
                        {lang === 'es' ? 'Mín.' : 'Min.'} {formatCurrency(d.minPayment, curr)}
                      </p>
                      {linkedPayments.length > 0 && (
                        <p className="mt-1 text-[11px] font-medium text-[var(--accent-emerald)]">
                          {lang === 'es'
                            ? `${linkedPayments.length} pago(s) vinculado(s) del historial: `
                            : `${linkedPayments.length} linked ledger payment(s): `}
                          <span className="font-mono tabular-nums">
                            {formatCurrency(linkedPaymentTotal, curr)}
                          </span>
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteDebt(d.id)}
                      aria-label={
                        lang === 'es' ? `Eliminar deuda ${label}` : `Remove debt ${label}`
                      }
                      className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-md text-[var(--text-muted)] hover:text-[var(--accent-terracotta)]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                );
              })
            )}
          </div>

          <form
            onSubmit={handleAddDebt}
            className="grid grid-cols-2 gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 lg:col-span-5"
          >
            <div className="col-span-2">
              <label htmlFor="nd-label" className="block text-[11px] font-medium text-[var(--text-secondary)]">
                {lang === 'es' ? 'Agregar tarjeta o préstamo' : 'Add card or loan'}
              </label>
              <input
                id="nd-label"
                type="text"
                value={newDebtLabel}
                onChange={(e) => setNewDebtLabel(e.target.value)}
                placeholder={lang === 'es' ? 'Ej. Tarjeta Mastercard' : 'e.g. Auto loan'}
                className="mt-1 min-h-[38px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-xs"
              />
            </div>
            <div>
              <label htmlFor="nd-cat" className="block text-[11px] text-[var(--text-muted)]">
                {lang === 'es' ? 'Tipo' : 'Type'}
              </label>
              <select
                id="nd-cat"
                value={newDebtCat}
                onChange={(e) => setNewDebtCat(e.target.value as DebtAccount['category'])}
                className="mt-1 min-h-[38px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 text-xs"
              >
                <option value="credit_card">{lang === 'es' ? 'Tarjeta' : 'Credit card'}</option>
                <option value="auto_loan">{lang === 'es' ? 'Auto' : 'Auto loan'}</option>
                <option value="personal_loan">{lang === 'es' ? 'Personal' : 'Personal loan'}</option>
                <option value="mortgage">{lang === 'es' ? 'Hipoteca' : 'Mortgage'}</option>
              </select>
            </div>
            <div>
              <label htmlFor="nd-bal" className="block text-[11px] text-[var(--text-muted)]">
                {lang === 'es' ? 'Saldo' : 'Balance'}
              </label>
              <input
                id="nd-bal"
                type="number"
                inputMode="decimal"
                min="1"
                value={newDebtBal}
                onChange={(e) => setNewDebtBal(e.target.value)}
                placeholder="1500"
                className="mt-1 min-h-[38px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 font-mono text-xs tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="nd-apr" className="block text-[11px] text-[var(--text-muted)]">
                {lang === 'es' ? 'Interés anual (%)' : 'Annual rate (%)'}
              </label>
              <input
                id="nd-apr"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.1"
                value={newDebtApr}
                onChange={(e) => setNewDebtApr(e.target.value)}
                className="mt-1 min-h-[38px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 font-mono text-xs tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="nd-min" className="block text-[11px] text-[var(--text-muted)]">
                {lang === 'es' ? 'Pago mínimo' : 'Min. payment'}
              </label>
              <input
                id="nd-min"
                type="number"
                inputMode="decimal"
                min="1"
                value={newDebtMin}
                onChange={(e) => setNewDebtMin(e.target.value)}
                className="mt-1 min-h-[38px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 font-mono text-xs tabular-nums"
              />
            </div>
            <button
              type="submit"
              className="fm-btn-gradient col-span-2 mt-1 inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lang === 'es' ? 'Simular deuda' : 'Add to simulator'}</span>
            </button>
          </form>
        </div>
      </section>

      <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-[var(--text-secondary)]">
          {lang === 'es'
            ? 'Cuando tengas tu fondo inicial listo y tus deudas caras bajo control, explora la escalera educativa de inversión.'
            : 'Once your starter cushion is ready and high-interest debt is under control, explore the educational investing ladder.'}
        </p>
        <button
          type="button"
          onClick={() => setSimulatorView('investing')}
          className="fm-btn-secondary min-h-[42px] shrink-0 rounded-xl px-4 py-2 text-xs font-semibold whitespace-nowrap"
        >
          {lang === 'es' ? 'Ver inversión avanzada' : 'View advanced investing'}
        </button>
      </div>
      </div>
      )}

      {simulatorView === 'investing' && (
      <div
        id="simulator-panel-investing"
        role="tabpanel"
        aria-labelledby="simulator-tab-investing"
        className="space-y-6"
      >
      <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-[var(--text-secondary)]">
          {lang === 'es'
            ? 'Sección solo educativa. No es asesoría financiera ni de inversión; prioriza tu ahorro de emergencia y deudas caras.'
            : 'Educational section only. Not financial or investment advice; prioritize emergency savings and high-interest debt first.'}
        </p>
        <button
          type="button"
          onClick={() => setSimulatorView('everyday')}
          className="fm-btn-secondary min-h-[42px] shrink-0 rounded-xl px-4 py-2 text-xs font-semibold whitespace-nowrap"
        >
          {lang === 'es' ? 'Volver a plan cotidiano' : 'Back to everyday plan'}
        </button>
      </div>
      {/* 3. Stage-Gated Savings & Investment Readiness Ladder */}
      <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold">
              {lang === 'es'
                ? 'Escalera paso a paso (antes de invertir)'
                : 'Step-by-step savings & investment ladder'}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              {lang === 'es'
                ? `Ajustada a tu edad (${profile.age}), deuda cara (${formatCurrency(ladder.highInterestDebtTotal, curr)}) y respaldo (${ladder.emergencyMonths === null ? 'sin gastos esenciales aún' : `${ladder.emergencyMonths.toFixed(1)} meses`}).`
                : `Adjusted for your age (${profile.age}), expensive debt (${formatCurrency(ladder.highInterestDebtTotal, curr)}), and cushion (${ladder.emergencyMonths === null ? 'no essential expenses yet' : `${ladder.emergencyMonths.toFixed(1)} months`}).`}
            </p>
          </div>
          <span className="font-mono text-xs font-semibold tabular-nums text-[var(--accent-emerald)]">
            {lang === 'es'
              ? `Referencia educativa: ${ladder.recommendedEquityPct}% acciones / ${ladder.recommendedFixedIncomePct}% renta fija`
              : `Educational mix: ${ladder.recommendedEquityPct}% stocks / ${ladder.recommendedFixedIncomePct}% bonds`}
          </span>
        </div>

        <div
          role="group"
          aria-label={lang === 'es' ? 'Pasos de la escalera de inversión' : 'Investment ladder steps'}
          className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
        >
          {ladder.stages.map((stageData) => {
            const stage = stageData.stage;
            const selected = selectedStage === stage;
            return (
              <button
                key={stage}
                type="button"
                aria-pressed={selected}
                onClick={() => setSelectedStage(stage)}
                className={`flex h-full min-h-[44px] min-w-0 flex-col items-start rounded-xl border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)] ${
                  selected
                    ? 'border-[var(--accent-emerald)] bg-[var(--accent-emerald-soft)] ring-1 ring-[var(--accent-emerald)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent-emerald)]/60 hover:bg-[var(--bg-subtle)]/60'
                }`}
              >
                <span className="flex w-full items-start justify-between gap-2 text-xs font-semibold text-[var(--text-primary)]">
                  <span className="min-w-0 break-words">{stageTitles[stage]}</span>
                  {stageData.unlocked ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--accent-emerald)]" aria-hidden="true" />
                  ) : (
                    <Lock className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                  )}
                </span>
                <span className="mt-2 block text-xs leading-relaxed text-[var(--text-secondary)]">
                  {stageSummaries[stage]}
                </span>
                {stageData.isCurrent && (
                  <span className="mt-3 inline-flex rounded-full border border-[var(--accent-emerald)]/40 bg-[var(--bg-surface)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-emerald)]">
                    {lang === 'es' ? 'Enfoque actual' : 'Current focus'}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div
          className="mt-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4"
          aria-live="polite"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-[var(--accent-emerald)]">
                {lang === 'es' ? `Detalle del paso ${selectedStage}` : `Step ${selectedStage} details`}
              </p>
              <h3 className="mt-0.5 font-display text-base font-semibold break-words">
                {stageTitles[selectedStage]}
              </h3>
            </div>
            {selectedStageData?.isCurrent && (
              <span className="inline-flex rounded-full bg-[var(--accent-emerald-soft)] px-2.5 py-1 text-[10px] font-semibold text-[var(--accent-emerald)]">
                {lang === 'es' ? 'Tu enfoque actual' : 'Your current focus'}
              </span>
            )}
          </div>

          <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
            {stagePurposes[selectedStage]}
          </p>

          <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
            <div className="min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
              <p className="text-[11px] font-medium text-[var(--text-muted)]">
                {lang === 'es' ? 'Gastos esenciales' : 'Essential expenses'}
              </p>
              <p className="mt-1 text-xs font-semibold break-words text-[var(--text-primary)]">
                {essentialsStatus}
              </p>
            </div>
            <div className="min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
              <p className="text-[11px] font-medium text-[var(--text-muted)]">
                {lang === 'es' ? 'Ahorro y meses cubiertos' : 'Savings and months covered'}
              </p>
              <p className="mt-1 text-xs font-semibold break-words text-[var(--text-primary)]">
                {savingsStatus}
              </p>
            </div>
            <div className="min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
              <p className="text-[11px] font-medium text-[var(--text-muted)]">
                {lang === 'es' ? 'Deuda cara (12%+ anual)' : 'High-interest debt (12%+ APR)'}
              </p>
              <p className="mt-1 text-xs font-semibold break-words text-[var(--text-primary)]">
                {debtStatus}
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-3 rounded-lg border border-[var(--accent-emerald)]/30 bg-[var(--bg-surface)] p-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="min-w-0 text-xs leading-relaxed text-[var(--text-primary)]">
              <span className="font-semibold">
                {lang === 'es' ? 'Tu estatus: ' : 'Your status: '}
              </span>
              {selectedStageStatus}
            </p>
            <button
              type="button"
              onClick={() => handleLadderAction(selectedStageAction)}
              className="fm-btn-gradient inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)] sm:w-auto"
            >
              <span>{selectedStageAction.label}</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {/* 4. Regional Alternatives Atlas & Anti-Scam Check */}
      <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold">
              {lang === 'es'
                ? `Opciones de ahorro e inversión en ${regionCfg.shortLabel[lang]}`
                : `Savings & investment options in ${regionCfg.shortLabel[lang]}`}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              {lang === 'es'
                ? 'Comparativa educativa sin conflictos de interés ni comisiones bancarias.'
                : 'Unbiased educational overview across cash, government bonds, index funds, and capped risk.'}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--accent-terracotta)]/30 bg-[var(--accent-terracotta-soft)] px-3.5 py-2.5 text-xs sm:max-w-sm">
            <div className="flex items-center gap-1.5 font-semibold text-[var(--accent-terracotta)]">
              <AlertOctagon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {lang === 'es' ? 'Verificador oficial' : 'Official regulator check'}:{' '}
                {regionCfg.regulatorName[lang]}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-[var(--text-primary)]">
              {regionCfg.regulatorVerifyHint[lang]}
            </p>
          </div>
        </div>

        <div className="mt-4 divide-y divide-[var(--border-hairline)] overflow-hidden rounded-xl border border-[var(--border-hairline)]">
          {regionCfg.alternatives.map((alt) => {
            const expanded = expandedAlternative === alt.category;
            const detail = ALTERNATIVE_DETAILS[alt.category];
            const panelId = `regional-alt-details-${alt.category}`;
            return (
              <div key={alt.category} className="min-w-0">
                <button
                  type="button"
                  aria-expanded={expanded}
                  aria-controls={panelId}
                  onClick={() =>
                    setExpandedAlternative((current) =>
                      current === alt.category ? null : alt.category,
                    )
                  }
                  className={`flex min-h-[44px] w-full items-center justify-between gap-3 px-3 py-3 text-left transition-colors hover:bg-[var(--bg-canvas)] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--accent-emerald)] ${
                    expanded ? 'bg-[var(--bg-canvas)]' : ''
                  }`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-semibold text-[var(--text-primary)] break-words">
                      {alt.name[lang]}
                    </span>
                    <span className="mt-0.5 block font-mono text-[11px] font-semibold tabular-nums text-[var(--accent-emerald)]">
                      {alt.typicalYield[lang]}
                    </span>
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-[var(--text-secondary)] transition-transform ${expanded ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </button>
                {expanded && (
                  <div
                    id={panelId}
                    className="border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-3 text-xs"
                  >
                    <dl className="space-y-2.5">
                      <div className="min-w-0">
                        <dt className="font-semibold text-[var(--text-primary)]">
                          {lang === 'es' ? 'Ideal para' : 'Best for'}
                        </dt>
                        <dd className="mt-0.5 break-words leading-relaxed text-[var(--text-secondary)]">
                          {detail.bestFor[lang]} {withPeriod(alt.educationalNote[lang])}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="font-semibold text-[var(--text-primary)]">
                          {lang === 'es' ? 'Riesgo y liquidez' : 'Risk & liquidity'}
                        </dt>
                        <dd className="mt-0.5 break-words leading-relaxed text-[var(--text-secondary)]">
                          {detail.riskLiquidity[lang]}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="font-semibold text-[var(--text-primary)]">
                          {lang === 'es' ? 'Qué verificar' : 'What to verify'}
                        </dt>
                        <dd className="mt-0.5 break-words leading-relaxed text-[var(--text-secondary)]">
                          <span className="block">{detail.whatToVerify[lang]}</span>
                          <span className="mt-1 block">
                            {lang === 'es' ? 'Costos a revisar: ' : 'Fee check: '}
                            {withPeriod(alt.feeNote[lang])}
                          </span>
                        </dd>
                      </div>
                    </dl>
                    <button
                      type="button"
                      onClick={() =>
                        onAskTutor(buildAlternativePrompt(alt, regionCfg.shortLabel, lang))
                      }
                      className="fm-btn-secondary mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)] sm:w-auto"
                    >
                      <MessageSquareText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {lang === 'es' ? 'Preguntar al Tutor sobre esto' : 'Ask Tutor about this'}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <p className="mt-4 flex items-center gap-1.5 border-t border-[var(--border-hairline)] pt-3 text-[11px] text-[var(--text-muted)]">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            {lang === 'es'
              ? 'Nunca pongas dinero del alquiler, supermercado o fondo de emergencia en opciones que suben y bajan fuerte. Simulación educativa.'
              : 'Never place rent, grocery, or emergency funds into volatile options. Educational simulation only.'}
          </span>
        </p>
      </section>
      </div>
      )}
    </div>
  );
};
