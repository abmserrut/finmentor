import React, {useState} from 'react';
import {AlertOctagon, CheckCircle2, Lock, Plus, ShieldCheck, Trash2} from 'lucide-react';
import type {AppState, DebtAccount} from '../types/finance';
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
} from '../services/i18nService';

interface SimulatorEmpowermentViewProps {
  state: AppState;
  onAddDebt: (debt: DebtAccount) => void;
  onDeleteDebt: (id: string) => void;
}

export const SimulatorEmpowermentView: React.FC<SimulatorEmpowermentViewProps> = ({
  state,
  onAddDebt,
  onDeleteDebt,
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

  const perMonthSuffix = lang === 'es' ? '/mes' : '/mo';
  const yearsUnit = lang === 'es' ? 'años' : 'years';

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
            <h2 className="font-display text-lg font-semibold">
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
              -{activeDebtRes.monthsSaved} {lang === 'es' ? 'meses antes' : 'months earlier'}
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
                : lang === 'es'
                  ? 'Ambos métodos coinciden aquí porque tu deuda más cara también es la menor.'
                  : 'Both methods match here because your highest-rate debt is also the smallest.'}
            </p>
          </div>
        </div>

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

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              stage: 1,
              title: lang === 'es' ? 'Paso 1: 1 mes de respaldo + deuda cara' : 'Step 1: 1-month buffer & costly debt',
              desc:
                lang === 'es'
                  ? 'Baja primero tarjetas sobre 12% de interés anual antes de invertir con riesgo.'
                  : 'Pay down debt above 12% yearly interest first. No safe option beats 24% interest.',
            },
            {
              stage: 2,
              title: lang === 'es' ? 'Paso 2: Fondo de 3 a 6 meses' : 'Step 2: 3 to 6 month emergency fund',
              desc:
                lang === 'es'
                  ? 'Cuenta de ahorro remunerada, cooperativa o bonos del Estado disponibles.'
                  : 'High-yield savings or government bills without stock-market swings.',
            },
            {
              stage: 3,
              title: lang === 'es' ? 'Paso 3: Fondos indexados de bajo costo' : 'Step 3: Low-fee broad index funds',
              desc:
                lang === 'es'
                  ? `0.05% vs. 2% de comisión bancaria ahorra ${formatCurrency(ladder.feeDragSaved20Yr, curr, true)} en 20 años.`
                  : `0.05% vs. 2% bank fee saves ${formatCurrency(ladder.feeDragSaved20Yr, curr, true)} over 20 years.`,
            },
            {
              stage: 4,
              title: lang === 'es' ? 'Paso 4: Porción opcional (1% a 5%)' : 'Step 4: Optional slice (1% to 5% cap)',
              desc:
                lang === 'es'
                  ? `Prueba de caída del 50% en Bitcoin: tope ${formatCurrency(ladder.btcSatelliteMaxAmount, curr, true)} (bajaría -${formatCurrency(ladder.btcStressTestLoss50Pct, curr, true)}).`
                  : `Bitcoin 50% drop check: 5% cap = ${formatCurrency(ladder.btcSatelliteMaxAmount, curr, true)} (could drop -${formatCurrency(ladder.btcStressTestLoss50Pct, curr, true)}).`,
            },
          ].map((item, idx) => {
            const st = ladder.stages[idx];
            return (
              <div
                key={item.stage}
                className={`flex h-full flex-col justify-between rounded-xl border p-4 ${
                  st.isCurrent
                    ? 'border-[var(--accent-emerald)] bg-[var(--accent-emerald-soft)]/50'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                  <span>{item.title}</span>
                  {st.unlocked ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--accent-emerald)]" aria-hidden="true" />
                  ) : (
                    <Lock className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                  )}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {item.desc}
                </p>
              </div>
            );
          })}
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

        <div className="mt-4 divide-y divide-[var(--border-hairline)]">
          {regionCfg.alternatives.map((alt) => (
            <div
              key={alt.category}
              className="grid gap-2 py-3 text-xs sm:grid-cols-12 sm:items-center"
            >
              <div className="sm:col-span-4">
                <p className="font-semibold text-[var(--text-primary)]">{alt.name[lang]}</p>
              </div>
              <div className="font-mono font-semibold tabular-nums text-[var(--accent-emerald)] sm:col-span-3">
                {alt.typicalYield[lang]}
              </div>
              <div className="text-[var(--text-secondary)] sm:col-span-5">
                <span>{alt.feeNote[lang]}</span> · <span>{alt.educationalNote[lang]}</span>
              </div>
            </div>
          ))}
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
