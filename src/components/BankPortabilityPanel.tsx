import React, {useState} from 'react';
import {ChevronDown, Copy, CreditCard, Download, PiggyBank, ShieldCheck, Wallet} from 'lucide-react';
import type {AppState} from '../types/finance';
import {
  buildPaydayTransferPlan,
  formatPaydayTransferChecklist,
  type PaydayTransferStep,
} from '../services/bankPortabilityService';
import {formatCurrency} from '../services/i18nService';

interface BankPortabilityPanelProps {
  state: AppState;
  onSelectImport: () => void;
  onOpenQuickLog: () => void;
}

type PanelTab = 'fromBank' | 'toBank';

const STEP_ICONS = {
  essentials: Wallet,
  savings: PiggyBank,
  debt: CreditCard,
  fun: Wallet,
} as const;

function copyFallback(text: string): boolean {
  if (typeof document === 'undefined' || !document.body) return false;
  const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const temporaryField = document.createElement('textarea');
  temporaryField.value = text;
  temporaryField.setAttribute('readonly', '');
  temporaryField.className = 'fixed left-[-9999px] top-0 opacity-0';
  document.body.appendChild(temporaryField);
  temporaryField.focus();
  temporaryField.select();
  let copied = false;
  try {
    copied = document.execCommand('copy');
  } catch {
    copied = false;
  } finally {
    temporaryField.remove();
    previousFocus?.focus();
  }
  return copied;
}

export const BankPortabilityPanel: React.FC<BankPortabilityPanelProps> = ({
  state,
  onSelectImport,
  onOpenQuickLog,
}) => {
  const lang = state.profile.language;
  const es = lang === 'es';
  const [expanded, setExpanded] = useState(false);
  const [activeTab, setActiveTab] = useState<PanelTab>('fromBank');
  const [copyStatus, setCopyStatus] = useState('');
  const plan = buildPaydayTransferPlan(state, lang);
  const checklist = formatPaydayTransferChecklist(
    plan,
    state.profile.currency,
    state.profile.region,
    lang,
  );

  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, current: PanelTab) => {
    const next = event.key === 'ArrowRight'
      ? current === 'fromBank' ? 'toBank' : 'fromBank'
      : event.key === 'ArrowLeft'
        ? current === 'toBank' ? 'fromBank' : 'toBank'
        : null;
    if (!next) return;
    event.preventDefault();
    setActiveTab(next);
    document.getElementById(`bank-portability-tab-${next}`)?.focus();
  };

  const handleCopy = async () => {
    let copied = false;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(checklist);
        copied = true;
      }
    } catch {
      copied = false;
    }
    if (!copied) copied = copyFallback(checklist);
    setCopyStatus(
      copied
        ? es ? 'Copiado' : 'Copied'
        : es ? 'No se pudo copiar. Selecciona y copia el texto.' : 'Could not copy. Select and copy the text.',
    );
  };

  return (
    <section className="mb-4 min-w-0 overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls="bank-portability-panel-content"
        onClick={() => setExpanded((open) => !open)}
        className="flex min-h-[56px] w-full min-w-0 items-center justify-between gap-3 px-4 py-3 text-left sm:px-5"
      >
        <span className="min-w-0">
          <span className="block break-words text-sm font-semibold text-[var(--text-primary)]">
            {es ? 'Mover datos con tu banco (sin claves)' : 'Move data with your bank (no passwords)'}
          </span>
          <span className="mt-0.5 block text-[11px] text-[var(--text-secondary)]">
            {es ? 'Importa movimientos o prepara tu siguiente pago.' : 'Bring in activity or plan your next payday.'}
          </span>
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[var(--text-secondary)] transition-transform ${expanded ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {expanded && (
        <div
          id="bank-portability-panel-content"
          role="region"
          aria-label={es ? 'Opciones para mover datos' : 'Data transfer options'}
          className="min-w-0 border-t border-[var(--border-hairline)] p-3 sm:p-5"
        >
          <div role="tablist" aria-label={es ? 'Dirección del movimiento' : 'Transfer direction'} className="grid min-w-0 grid-cols-2 gap-2">
            <button
              id="bank-portability-tab-fromBank"
              type="button"
              role="tab"
              aria-selected={activeTab === 'fromBank'}
              aria-controls="bank-portability-tabpanel-fromBank"
              tabIndex={activeTab === 'fromBank' ? 0 : -1}
              onKeyDown={(event) => handleTabKeyDown(event, 'fromBank')}
              onClick={() => setActiveTab('fromBank')}
              className={`min-h-[46px] min-w-0 rounded-xl px-2 py-2 text-[11px] font-semibold leading-tight sm:text-xs ${
                activeTab === 'fromBank'
                  ? 'bg-[var(--accent-emerald)] text-[var(--btn-primary-text)]'
                  : 'border border-[var(--border-control)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
              }`}
            >
              {es ? 'De tu banco a FinMentor' : 'From your bank to FinMentor'}
            </button>
            <button
              id="bank-portability-tab-toBank"
              type="button"
              role="tab"
              aria-selected={activeTab === 'toBank'}
              aria-controls="bank-portability-tabpanel-toBank"
              tabIndex={activeTab === 'toBank' ? 0 : -1}
              onKeyDown={(event) => handleTabKeyDown(event, 'toBank')}
              onClick={() => {
                setActiveTab('toBank');
                setCopyStatus('');
              }}
              className={`min-h-[46px] min-w-0 rounded-xl px-2 py-2 text-[11px] font-semibold leading-tight sm:text-xs ${
                activeTab === 'toBank'
                  ? 'bg-[var(--accent-emerald)] text-[var(--btn-primary-text)]'
                  : 'border border-[var(--border-control)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
              }`}
            >
              {es ? 'De FinMentor a tu banco' : 'From FinMentor to your bank'}
            </button>
          </div>

          {activeTab === 'fromBank' ? (
            <div id="bank-portability-tabpanel-fromBank" role="tabpanel" aria-labelledby="bank-portability-tab-fromBank" className="mt-4 min-w-0">
              <div className="flex items-center gap-2">
                <Download className="h-4 w-4 shrink-0 text-[var(--accent-emerald)]" aria-hidden="true" />
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  {es ? '3 pasos, unos 30 segundos' : '3 steps, about 30 seconds'}
                </h3>
              </div>
              <ol className="mt-3 grid min-w-0 gap-2 sm:grid-cols-3">
                {[
                  es ? 'Entra a la banca en línea y busca tus movimientos.' : 'Open online banking and find your activity.',
                  es ? 'Descarga un extracto reciente en una hoja de cálculo.' : 'Download a recent statement as a spreadsheet file.',
                  es ? 'Vuelve aquí y sube el archivo de movimientos.' : 'Return here and upload your statement file.',
                ].map((step, index) => (
                  <li key={step} className="flex min-w-0 items-start gap-2 rounded-xl bg-[var(--bg-canvas)] p-3">
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--accent-emerald-soft)] text-[11px] font-bold text-[var(--accent-positive)]">
                      {index + 1}
                    </span>
                    <span className="min-w-0 break-words text-xs leading-relaxed text-[var(--text-secondary)]">{step}</span>
                  </li>
                ))}
              </ol>

              <div className="mt-3 grid min-w-0 gap-2 sm:grid-cols-3">
                {[
                  es ? 'No escribas ni compartas claves bancarias.' : 'Never enter or share bank passwords.',
                  es ? 'Ocultamos los números de cuenta que detectamos.' : 'We hide the account numbers we detect.',
                  es ? 'El archivo se lee por un momento en este equipo y luego se descarta.' : 'The file is read briefly on this device, then discarded.',
                ].map((notice) => (
                  <p key={notice} className="flex min-w-0 items-start gap-2 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                    <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-emerald)]" aria-hidden="true" />
                    <span className="min-w-0 break-words">{notice}</span>
                  </p>
                ))}
              </div>
              <button
                type="button"
                onClick={onSelectImport}
                className="fm-btn-gradient fm-gradient-border mt-4 inline-flex min-h-[42px] max-w-full items-center justify-center gap-2 rounded-xl px-4 text-xs font-semibold"
              >
                <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="break-words">{es ? 'Elegir archivo de movimientos' : 'Choose statement file'}</span>
              </button>
            </div>
          ) : (
            <div id="bank-portability-tabpanel-toBank" role="tabpanel" aria-labelledby="bank-portability-tab-toBank" className="mt-4 min-w-0">
              {plan.isEmpty ? (
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
                  <div className="flex items-start gap-2">
                    <Wallet className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-emerald)]" aria-hidden="true" />
                    <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                      {es
                        ? 'Registra un ingreso o movimiento para preparar un plan por ciclo de pago.'
                        : 'Add income or activity to prepare a plan for your pay cycle.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenQuickLog}
                    className="fm-btn-secondary mt-3 inline-flex min-h-[38px] items-center gap-2 rounded-lg px-3 text-xs font-semibold"
                  >
                    {es ? 'Registrar ingreso o movimiento' : 'Add income or activity'}
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex min-w-0 flex-wrap items-start justify-between gap-2 rounded-xl bg-[var(--bg-canvas)] p-3">
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-[var(--text-secondary)]">
                        {es ? 'Ingreso por ciclo' : 'Income per pay cycle'}
                      </p>
                      <p className="mt-1 break-words font-mono text-lg font-bold tabular-nums text-[var(--text-primary)]">
                        {formatCurrency(plan.incomePerCycle, state.profile.currency)}
                      </p>
                    </div>
                    <span className="max-w-full break-words rounded-lg border border-[var(--border-control)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)]">
                      {plan.cycleLabel}
                    </span>
                  </div>

                  <ol className="mt-3 space-y-2">
                    {plan.steps.map((step) => (
                      <TransferStepCard
                        key={step.id}
                        step={step}
                        currency={state.profile.currency}
                      />
                    ))}
                  </ol>
                  <p className="mt-3 rounded-lg border border-[var(--border-hairline)] px-3 py-2 text-[11px] leading-relaxed text-[var(--text-muted)]">
                    {plan.disclaimer}
                  </p>
                  <div className="mt-3 flex min-w-0 flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopy()}
                      className="fm-btn-secondary fm-gradient-border inline-flex min-h-[40px] items-center gap-2 rounded-xl px-3.5 text-xs font-semibold"
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      {es ? 'Copiar resumen' : 'Copy summary'}
                    </button>
                    <span role="status" aria-live="polite" className="min-w-0 break-words text-xs text-[var(--accent-positive)]">
                      {copyStatus}
                    </span>
                  </div>
                  <pre className="mt-2 max-h-48 overflow-y-auto whitespace-pre-wrap break-words rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                    {checklist}
                  </pre>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
};

const TransferStepCard: React.FC<{step: PaydayTransferStep; currency: AppState['profile']['currency']}> = ({step, currency}) => {
  const Icon = STEP_ICONS[step.kind];
  return (
    <li className="flex min-w-0 items-start gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
          <p className="min-w-0 break-words text-xs font-semibold text-[var(--text-primary)]">{step.label}</p>
          <p className="shrink-0 font-mono text-xs font-bold tabular-nums text-[var(--text-primary)]">
            {formatCurrency(step.amount, currency)}
          </p>
        </div>
        <p className="mt-1 break-words text-[11px] leading-relaxed text-[var(--text-secondary)]">{step.detail}</p>
      </div>
    </li>
  );
};
