import React, {useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  ExternalLink,
  History,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Trophy,
  Upload,
  X,
} from 'lucide-react';
import type {AppState, ConnectorItem, LanguageCode, WorkspaceTab} from '../types/finance';
import {
  CHALLENGES_CATALOG,
  CONNECTOR_REGISTRY,
  getChallengeStepChecks,
} from '../services/connectorRegistry';
import {UI_COPY, formatCurrency} from '../services/i18nService';
import {
  MAX_BACKUP_BYTES,
  MAX_SNAPSHOTS,
  parseBackupJson,
  type StateSnapshot,
} from '../services/storageService';
import {
  formatSnapshotTimestamp,
  getSnapshotTransactionCountLabel,
  getBackupErrorMessage,
  getSnapshotReasonLabel,
} from '../services/storageDiagnostics';
import {useDialog} from '../hooks/useDialog';
import {handleClientLinkClick} from '../navigation';
import {Disclosure} from './ui/Disclosure';

/* 1. CHALLENGES & FREE LEARNING RESOURCES */
interface HubViewProps {
  state: AppState;
  onToggleChallengeStep: (challengeId: string, stepIndex: number) => void;
  onNavigate: (tab: WorkspaceTab) => void;
}

export const ChallengesHubView: React.FC<HubViewProps> = ({
  state,
  onToggleChallengeStep,
  onNavigate,
}) => {
  const {profile, challengeProgress} = state;
  const challengeChecklists = state.challengeChecklists ?? {};
  const lang = profile.language;
  const curr = profile.currency;
  const [filterType, setFilterType] = useState<'all' | ConnectorItem['providerType']>(
    profile.mode === 'launchpad' ? 'launchpad_jobs' : 'all',
  );

  const visibleConnectors = CONNECTOR_REGISTRY.filter((c) => {
    return filterType === 'all' || c.providerType === filterType;
  });

  const perMonthSuffix = lang === 'es' ? '/mes' : '/mo';
  const getDestinationLabel = (tab: WorkspaceTab) => {
    const navLabel = UI_COPY[lang].nav[tab];
    return lang === 'es' ? `Abrir ${navLabel}` : `Open ${navLabel}`;
  };

  return (
    <div className="space-y-6">
      {/* Practical Manual Checklists */}
      <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
        <div className="flex items-center gap-2">
          <Trophy className="h-5 w-5 text-[var(--accent-emerald)]" aria-hidden="true" />
          <h1 className="font-display text-xl font-bold">
            {lang === 'es' ? 'Retos rápidos de 2 minutos' : '2-minute practical challenges'}
          </h1>
        </div>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          {lang === 'es'
            ? 'Pasos pequeños conectados con tu presupuesto real para crear buenos hábitos sin estrés.'
            : 'Small actions tied to your real budget to build steady habits without overwhelm.'}
        </p>

        <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {CHALLENGES_CATALOG.map((ch) => {
            const total = Math.max(1, ch.steps.length || ch.stepsTotal);
            const checks = getChallengeStepChecks(ch, challengeChecklists, challengeProgress);
            const done = checks.filter(Boolean).length;
            const pctComplete = Math.round((done / total) * 100);
            return (
              <article
                key={ch.id}
                className="flex min-w-0 flex-col rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4"
              >
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-medium text-[var(--text-muted)]">
                  <span>
                    {ch.durationDays} {lang === 'es' ? 'días' : 'days'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {lang === 'es' ? 'Estimación de ejemplo' : 'Illustrative estimate'}: +
                    {formatCurrency(ch.estimatedImpactMonthly, curr, true)}
                    {perMonthSuffix}
                  </span>
                </div>
                <h2 className="mt-1.5 font-display text-base font-semibold break-words">
                  {ch.title[lang]}
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                  <span className="font-semibold text-[var(--text-primary)]">
                    {lang === 'es' ? 'Meta: ' : 'Goal: '}
                  </span>
                  {ch.description[lang]}
                </p>

                <div className="mt-4 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-[var(--text-secondary)]">
                      {lang === 'es' ? 'Progreso' : 'Progress'}
                    </span>
                    <span className="font-mono font-semibold tabular-nums">
                      {done}/{total}
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label={
                      lang === 'es'
                        ? `Progreso de la lista: ${ch.title.es}`
                        : `Checklist progress: ${ch.title.en}`
                    }
                    aria-valuenow={done}
                    aria-valuemin={0}
                    aria-valuemax={total}
                    className="h-2.5 w-full overflow-hidden rounded-full border border-[var(--border-control)]/50 bg-[var(--bg-subtle)]"
                  >
                    <div
                      className="h-full rounded-full bg-[var(--accent-emerald)] transition-[width] duration-300"
                      style={{width: `${pctComplete}%`}}
                    />
                  </div>
                </div>

                <ul className="mt-3 space-y-1.5 border-t border-[var(--border-hairline)] pt-3">
                  {ch.steps.map((step, stepIndex) => {
                    const checked = checks[stepIndex] === true;
                    const checkboxId = `challenge-${ch.id}-step-${stepIndex}`;
                    return (
                      <li key={`${ch.id}-step-${stepIndex}`} className="min-w-0">
                        <label
                          htmlFor={checkboxId}
                          className={`flex min-h-[44px] cursor-pointer items-start gap-2.5 rounded-lg border px-2.5 py-2 text-xs leading-relaxed transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--accent-emerald)] ${
                            checked
                              ? 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)]'
                              : 'border-transparent text-[var(--text-primary)] hover:border-[var(--border-control)] hover:bg-[var(--bg-surface)]'
                          }`}
                        >
                          <input
                            id={checkboxId}
                            type="checkbox"
                            checked={checked}
                            onChange={() => onToggleChallengeStep(ch.id, stepIndex)}
                            className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[var(--accent-emerald)]"
                          />
                          <span
                            className={`min-w-0 break-words ${checked ? 'line-through' : ''}`}
                          >
                            {step.text[lang]}
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>

                <p className="mt-3 text-[11px] leading-relaxed text-[var(--text-muted)]">
                  {lang === 'es'
                    ? 'Lista manual: marca cada paso cuando lo completes.'
                    : 'Self-tracked checklist: check off each step as you finish it.'}
                </p>

                <div className="mt-3 border-t border-[var(--border-hairline)] pt-2">
                  <button
                    type="button"
                    onClick={() => onNavigate(ch.actionTab)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-[var(--accent-emerald)] underline-offset-4 transition-colors hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
                  >
                    <span>{getDestinationLabel(ch.actionTab)}</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <hr className="border-[var(--border-hairline)]" />

      {/* Open Directory of Regulators, NGOs & Free Training */}
      <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold">
              {lang === 'es'
                ? 'Directorio abierto de cursos, ONG y apoyo gratuito'
                : 'Open directory of regulators, nonprofits & free courses'}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              {lang === 'es'
                ? 'Enlaces oficiales verificados, sin anuncios invasivos ni venta de datos.'
                : 'Verified official resources with zero ad tracking or data selling.'}
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[
              {id: 'all' as const, es: 'Todos', en: 'All'},
              {id: 'launchpad_jobs' as const, es: 'Reimpulso y empleo', en: 'Fresh start & jobs'},
              {id: 'regulator' as const, es: 'Reguladores', en: 'Regulators'},
              {id: 'micro_course' as const, es: 'Cursos cortos', en: 'Short courses'},
              {id: 'supporter' as const, es: 'Aliados', en: 'Supporters'},
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={filterType === f.id}
                onClick={() => setFilterType(f.id)}
                className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)] ${
                  filterType === f.id
                    ? 'bg-[var(--accent-emerald)] text-[var(--btn-primary-text)]'
                    : 'border border-[var(--border-control)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--accent-emerald)] hover:text-[var(--text-primary)]'
                }`}
              >
                {f[lang]}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {visibleConnectors.map((conn) => (
            <article
              key={conn.id}
              className="flex min-w-0 flex-col justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 transition-colors hover:border-[var(--accent-emerald)]/60 focus-within:border-[var(--accent-emerald)]"
            >
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-[var(--accent-emerald)]">
                  {conn.verifiedNote[lang]} · {conn.durationLabel[lang]}
                </p>
                <h3 className="mt-1 font-display text-base font-semibold break-words">
                  {conn.name[lang]}
                </h3>
                <p className="mt-1 text-xs font-medium text-[var(--text-primary)]">
                  {conn.title[lang]}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {conn.summary[lang]}
                </p>
              </div>
              {conn.url.startsWith('http') && (
                <a
                  href={conn.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex min-h-[40px] items-center gap-1 self-start text-xs font-semibold text-[var(--accent-emerald)] underline-offset-4 transition-colors hover:text-[var(--accent-emerald-hover)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
                >
                  <span>{lang === 'es' ? 'Abrir sitio oficial' : 'Open official site'}</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </a>
              )}
            </article>
          ))}
        </div>
      </section>
    </div>
  );
};

/* 2. ABOUT & MISSION + FAIR PLANS VIEW */
export const AboutMissionView: React.FC<{
  lang: LanguageCode;
  onRestartTour: () => void;
}> = ({lang, onRestartTour}) => {
  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-medium text-[var(--accent-emerald)]">
              {lang === 'es' ? 'Compromiso sin conflictos de interés' : 'Zero-conflict empowerment mission'}
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold">
              {lang === 'es' ? 'Por qué existe FinMentor' : 'Why we built FinMentor'}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onRestartTour}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-semibold hover:border-[var(--accent-emerald)] whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5 text-[var(--accent-emerald)]" aria-hidden="true" />
              <span>{lang === 'es' ? 'Ver guía de 60 segundos' : 'Replay 60-second tour'}</span>
            </button>
            <a
              href="/landing"
              onClick={(event) => handleClientLinkClick(event, '/landing')}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-emerald)] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
            >
              <span>{lang === 'es' ? 'Ver página pública' : 'View public overview'}</span>
              <ExternalLink className="h-3.5 w-3.5 text-[var(--accent-emerald)]" aria-hidden="true" />
            </a>
          </div>
        </div>

        <p className="mt-4 max-w-3xl text-sm leading-relaxed text-[var(--text-secondary)]">
          {lang === 'es'
            ? 'La mayoría de las aplicaciones financieras ganan dinero vendiéndote tarjetas, préstamos caros o fondos con 2% de comisión. FinMentor hace lo contrario: te da cuentas claras directamente en tu propio equipo para que entiendas cada quincena, protejas tu salud y ocio sin culpa, y compares alternativas reales con claridad.'
            : 'Most finance apps earn money by pushing high-interest credit cards, payday advances, or 2% fee funds. FinMentor puts clear, exact math on your own device so you understand every paycheck, protect health and guilt-free fun, and evaluate bank offers clearly.'}
        </p>
      </section>

      {/* Fair Plans Comparison */}
      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-[var(--accent-emerald)] bg-[var(--bg-surface)] p-6">
          <p className="text-xs font-semibold text-[var(--accent-emerald)]">
            {lang === 'es' ? 'Uso personal y familiar' : 'Personal & family use'}
          </p>
          <h2 className="mt-1 font-display text-xl font-bold">
            {lang === 'es' ? '$0 / gratis para siempre' : '$0 / free forever'}
          </h2>
          <ul className="mt-4 space-y-2 text-xs text-[var(--text-secondary)]">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--accent-emerald)]" aria-hidden="true" />
              <span>
                {lang === 'es'
                  ? 'Los 6 modos de perfil (incluye Reimpulso sin ingresos)'
                  : 'All 6 profile modes (including zero-income Fresh Start)'}
              </span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--accent-emerald)]" aria-hidden="true" />
              <span>
                {lang === 'es'
                  ? 'Historial de movimientos, lectura privada de extractos y rotación de suscripciones'
                  : 'Activity history, private statement reading & subscription rotation'}
              </span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--accent-emerald)]" aria-hidden="true" />
              <span>
                {lang === 'es'
                  ? 'Simulador de deudas, proyecciones y glosario sin conexión'
                  : 'Debt simulator, savings projections & offline glossary'}
              </span>
            </li>
          </ul>
        </div>

        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
          <p className="text-xs font-semibold text-[var(--accent-emerald)]">
            {lang === 'es' ? 'Privacidad real hoy' : 'Real privacy today'}
          </p>
          <h2 className="mt-1 font-display text-xl font-bold">
            {lang === 'es' ? 'Control que puedes ejercer ahora' : 'Controls you can use now'}
          </h2>
          <ul className="mt-4 space-y-2 text-xs text-[var(--text-secondary)]">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--accent-emerald)]" aria-hidden="true" />
              <span>
                {lang === 'es'
                  ? 'Interruptor Solo local para bloquear consultas en línea'
                  : 'Local-Only switch that blocks online Tutor requests'}
              </span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--accent-emerald)]" aria-hidden="true" />
              <span>
                {lang === 'es'
                  ? 'Respaldo JSON para exportar y restaurar en tu equipo'
                  : 'JSON backup export and restore on your device'}
              </span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--accent-emerald)]" aria-hidden="true" />
              <span>
                {lang === 'es'
                  ? 'Puntos de guardado locales y borrado completo en un clic'
                  : 'Local restore points and one-click full data erase'}
              </span>
            </li>
          </ul>
        </div>
      </section>
    </div>
  );
};

/* 3. PRIVACY & DATA CONTROLS VIEW */
export interface VaultNotice {
  kind: 'success' | 'error';
  message: string;
}

interface PrivacyVaultProps {
  state: AppState;
  snapshots: StateSnapshot[];
  snapshotsLoading?: boolean;
  restoreNotice?: VaultNotice | null;
  onClearRestoreNotice?: () => void;
  onToggleLocalOnly: () => void;
  onToggleAiEnabled: () => void;
  onExportJson: () => void;
  onRequestRestoreBackup: (nextState: AppState, exportedAt?: string) => void;
  onRequestRestoreSnapshot: (snapshot: StateSnapshot) => void;
  onClearSnapshots: () => Promise<boolean>;
  onWipeAllData: () => void;
}

const PrivacyToggleSwitch: React.FC<{
  checked: boolean;
  onToggle: () => void;
  labelledBy: string;
  describedBy: string;
}> = ({checked, onToggle, labelledBy, describedBy}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-labelledby={labelledBy}
    aria-describedby={describedBy}
    onClick={onToggle}
    className="inline-flex min-h-[44px] min-w-[68px] shrink-0 items-center justify-center rounded-full px-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
  >
    <span
      aria-hidden="true"
      className={`relative inline-flex h-7 w-12 items-center rounded-full border-2 transition-colors duration-150 motion-reduce:transition-none ${
        checked
          ? 'border-[var(--accent-emerald)] bg-[var(--accent-emerald)]'
          : 'border-[var(--text-secondary)] bg-[var(--bg-canvas)]'
      }`}
    >
      <span
        className={`inline-block h-5 w-5 rounded-full shadow-sm transition-transform duration-150 motion-reduce:transition-none ${
          checked
            ? 'translate-x-[22px] bg-[var(--btn-primary-text)]'
            : 'translate-x-[3px] bg-[var(--text-secondary)]'
        }`}
      />
    </span>
  </button>
);

export const PrivacyVaultView: React.FC<PrivacyVaultProps> = ({
  state,
  snapshots,
  snapshotsLoading = false,
  restoreNotice = null,
  onClearRestoreNotice,
  onToggleLocalOnly,
  onToggleAiEnabled,
  onExportJson,
  onRequestRestoreBackup,
  onRequestRestoreSnapshot,
  onClearSnapshots,
  onWipeAllData,
}) => {
  const {profile} = state;
  const lang = profile.language;
  const copy = UI_COPY[lang];
  const [confirmWipe, setConfirmWipe] = useState(false);
  const [confirmClearSnaps, setConfirmClearSnaps] = useState(false);
  const [clearingSnaps, setClearingSnaps] = useState(false);
  const [localFileFeedback, setLocalFileFeedback] = useState<VaultNotice | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const wipeDialogRef = useRef<HTMLDivElement | null>(null);
  useDialog({dialogRef: wipeDialogRef, isOpen: confirmWipe, onClose: () => setConfirmWipe(false)});

  useEffect(() => {
    setConfirmClearSnaps(false);
  }, [snapshots.length]);

  const handleBackupFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    onClearRestoreNotice?.();
    setLocalFileFeedback(null);

    if (file.size > MAX_BACKUP_BYTES) {
      setLocalFileFeedback({
        kind: 'error',
        message: getBackupErrorMessage('too_large', lang),
      });
      return;
    }

    try {
      const rawText = await file.text();
      const parsed = parseBackupJson(rawText);
      if (!parsed.ok) {
        setLocalFileFeedback({
          kind: 'error',
          message: getBackupErrorMessage(parsed.errorCode, lang),
        });
        return;
      }
      onRequestRestoreBackup(parsed.state, parsed.exportedAt);
    } catch {
      setLocalFileFeedback({
        kind: 'error',
        message: getBackupErrorMessage('invalid_json', lang),
      });
    }
  };

  const handleConfirmClearSnapshots = async () => {
    setClearingSnaps(true);
    const cleared = await onClearSnapshots();
    setClearingSnaps(false);
    setConfirmClearSnaps(false);
    if (cleared) {
      setLocalFileFeedback({
        kind: 'success',
        message:
          lang === 'es'
            ? 'Se limpiaron todos los puntos de guardado locales.'
            : 'All automatic local restore points were cleared.',
      });
    }
  };

  const activeFeedback = localFileFeedback ?? restoreNotice;

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6">
        <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent-emerald)]">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          <span>{lang === 'es' ? 'Tú tienes el control' : 'You stay in control'}</span>
        </div>
        <h1 className="mt-1 font-display text-2xl font-bold">
          {lang === 'es' ? 'Privacidad y tus datos' : 'Privacy & your data'}
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[var(--text-secondary)]">
          {lang === 'es'
            ? 'FinMentor nunca te pide usuarios ni contraseñas bancarias. Tus movimientos se guardan de forma privada únicamente dentro de este navegador.'
            : 'FinMentor never asks for bank logins or passwords. Your entries stay saved privately inside this browser only.'}
        </p>

        <div className="mt-6 divide-y divide-[var(--border-hairline)]">
          <div className="flex items-start justify-between gap-4 py-4">
            <div className="min-w-0">
              <p id="privacy-local-only-label" className="text-sm font-semibold text-[var(--text-primary)]">
                {lang === 'es' ? 'Solo en este equipo' : 'Local-Only'}
              </p>
              <p id="privacy-local-only-help" className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                {profile.privacySettings.localOnly
                  ? lang === 'es'
                    ? 'Ayuda en línea en pausa mientras Solo local está activo.'
                    : 'Online help paused while Local-Only is on.'
                  : lang === 'es'
                    ? 'Tus datos se guardan solo en este navegador.'
                    : 'Your data stays saved in this browser only.'}
              </p>
            </div>
            <PrivacyToggleSwitch
              checked={profile.privacySettings.localOnly}
              onToggle={onToggleLocalOnly}
              labelledBy="privacy-local-only-label"
              describedBy="privacy-local-only-help"
            />
          </div>

          <div className="flex items-start justify-between gap-4 py-4">
            <div className="min-w-0">
              <p id="privacy-online-tutor-label" className="text-sm font-semibold text-[var(--text-primary)]">
                {lang === 'es' ? 'Tutor en línea' : 'Online tutor'}
              </p>
              <p id="privacy-online-tutor-help" className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                {profile.privacySettings.localOnly
                  ? lang === 'es'
                    ? 'En pausa por Solo local.'
                    : 'Paused by Local-Only.'
                  : profile.privacySettings.aiEnabled
                    ? lang === 'es'
                      ? 'Usa tu pregunta redactada y un resumen agregado.'
                      : 'Uses your redacted question and an aggregated summary.'
                    : lang === 'es'
                      ? 'Apagado: solo guía sin conexión.'
                      : 'Off: offline guide only.'}
              </p>
            </div>
            <PrivacyToggleSwitch
              checked={profile.privacySettings.aiEnabled}
              onToggle={onToggleAiEnabled}
              labelledBy="privacy-online-tutor-label"
              describedBy="privacy-online-tutor-help"
            />
          </div>
        </div>

        <div className="mt-4">
          <Disclosure title={lang === 'es' ? 'Cómo funciona' : 'How this works'}>
            <div className="space-y-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
              <p>
                {lang === 'es'
                  ? 'Tus movimientos, deudas, ahorros y perfil se quedan en este navegador. Solo local bloquea las consultas en línea antes de que salgan de tu equipo; los cálculos y el glosario siguen funcionando.'
                  : 'Your activity, debts, savings, and profile stay in this browser. Local-Only blocks online Tutor requests before they leave your device; calculations and the glossary keep working.'}
              </p>
              <p>
                {lang === 'es'
                  ? 'Con Solo local desactivado y el Tutor en línea activado, solo se envía tu pregunta redactada y un resumen numérico agregado. Se ocultan patrones comunes como correos, teléfonos y tarjetas, pero evita escribir nombres personales o datos de cuentas.'
                  : 'When Local-Only is off and Online tutor is on, only your redacted question and an aggregated numeric summary are sent. Common patterns such as emails, phone numbers, and cards are redacted, but avoid typing personal names or account details.'}
              </p>
              <p>
                {lang === 'es'
                  ? 'Las copias JSON y los puntos de guardado locales (máximo 5) se crean y se leen en tu navegador. Al restaurar, revisamos la estructura y el tamaño (máx. 5 MB) antes de aplicar el cambio; nada se sube a la nube.'
                  : 'JSON backups and local restore points (max 5) are created and read in your browser. Before restoring, we validate the structure and size (max 5 MB) in your browser; nothing is uploaded to the cloud.'}
              </p>
              <a
                href="https://github.com/abmserrut/finmentor/blob/main/docs/PRIVACY_LEY_81_PANAMA.md"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-w-0 items-center gap-1 text-[11px] font-semibold text-[var(--accent-emerald)] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
              >
                <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span className="break-words">
                  {lang === 'es'
                    ? 'Base de privacidad y notas de Ley 81 · finmentor.hundredth217@aleeas.com'
                    : 'Privacy baseline & Ley 81 notes · finmentor.hundredth217@aleeas.com'}
                </span>
              </a>
            </div>
          </Disclosure>
        </div>

        <div className="mt-6 flex flex-wrap gap-3 border-t border-[var(--border-hairline)] pt-5">
          <button
            type="button"
            onClick={onExportJson}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-semibold hover:border-[var(--accent-emerald)]"
          >
            <Download className="h-4 w-4 text-[var(--accent-emerald)]" aria-hidden="true" />
            <span>{copy.actions.exportBackup}</span>
          </button>

          <input
            ref={fileInputRef}
            id="privacy-backup-json-input"
            type="file"
            accept=".json,application/json"
            onChange={(e) => void handleBackupFileChange(e)}
            className="sr-only"
            aria-label={lang === 'es' ? 'Seleccionar archivo de respaldo' : 'Select backup file'}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border-control)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold hover:border-[var(--accent-emerald)]"
          >
            <Upload className="h-4 w-4 text-[var(--accent-emerald)]" aria-hidden="true" />
            <span>
              {lang === 'es' ? 'Restaurar archivo de respaldo' : 'Restore backup file'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setConfirmWipe(true)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--accent-terracotta)]/40 bg-[var(--accent-terracotta-soft)] px-4 py-2 text-xs font-semibold text-[var(--accent-terracotta)]"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>{copy.actions.wipeData}</span>
          </button>
        </div>

        {activeFeedback && (
          <div
            role={activeFeedback.kind === 'error' ? 'alert' : 'status'}
            aria-live={activeFeedback.kind === 'error' ? 'assertive' : 'polite'}
            className={`mt-4 flex items-start justify-between gap-3 rounded-xl border p-3.5 text-xs ${
              activeFeedback.kind === 'error'
                ? 'border-[var(--accent-terracotta)]/45 bg-[var(--accent-terracotta-soft)] text-[var(--text-primary)]'
                : 'border-[var(--accent-emerald)]/40 bg-[var(--accent-emerald-soft)] text-[var(--text-primary)]'
            }`}
          >
            <div className="flex min-w-0 items-start gap-2">
              {activeFeedback.kind === 'error' ? (
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-terracotta)]"
                  aria-hidden="true"
                />
              ) : (
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-positive)]"
                  aria-hidden="true"
                />
              )}
              <span className="leading-relaxed break-words">{activeFeedback.message}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setLocalFileFeedback(null);
                onClearRestoreNotice?.();
              }}
              aria-label={lang === 'es' ? 'Cerrar mensaje' : 'Dismiss message'}
              className="inline-flex min-h-[32px] min-w-[32px] shrink-0 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]/70"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

      </section>

      {/* Automatic local restore points (max 5) */}
      <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent-emerald)]">
              <History className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {lang === 'es' ? 'Red de seguridad local' : 'Local safety net'} ·{' '}
                <span className="font-mono tabular-nums">
                  {snapshots.length}/{MAX_SNAPSHOTS}
                </span>
              </span>
            </div>
            <h2 className="mt-1 font-display text-lg font-bold">
              {lang === 'es'
                ? 'Puntos de guardado locales automáticos (máx. 5)'
                : 'Automatic local restore points (max 5)'}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
              {lang === 'es'
                ? 'Hasta 5 copias locales automáticas en este navegador.'
                : 'Up to 5 automatic local copies in this browser.'}
            </p>
          </div>

          {snapshots.length > 0 && (
            <div className="shrink-0">
              {confirmClearSnaps ? (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={clearingSnaps}
                    onClick={() => void handleConfirmClearSnapshots()}
                    className="inline-flex min-h-[38px] items-center rounded-xl bg-[var(--accent-terracotta)] px-3 py-1.5 text-xs font-semibold text-[var(--btn-primary-text)] disabled:opacity-50"
                  >
                    {lang === 'es' ? 'Sí, limpiar' : 'Yes, clear'}
                  </button>
                  <button
                    type="button"
                    disabled={clearingSnaps}
                    onClick={() => setConfirmClearSnaps(false)}
                    className="fm-btn-secondary inline-flex min-h-[38px] items-center rounded-xl px-3 py-1.5 text-xs font-medium"
                  >
                    {lang === 'es' ? 'Cancelar' : 'Cancel'}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClearSnaps(true)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-semibold text-[var(--text-secondary)] hover:border-[var(--accent-terracotta)] hover:text-[var(--accent-terracotta)]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{lang === 'es' ? 'Limpiar puntos de guardado' : 'Clear restore points'}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {snapshotsLoading ? (
          <p className="mt-4 text-xs text-[var(--text-secondary)]">
            {lang === 'es' ? 'Cargando puntos de guardado...' : 'Loading restore points...'}
          </p>
        ) : snapshots.length === 0 ? (
          <div className="mt-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 text-xs text-[var(--text-secondary)]">
            {lang === 'es'
              ? 'Aún no hay copias locales automáticas en este navegador.'
              : 'No automatic local copies are saved in this browser yet.'}
          </div>
        ) : (
          <ul className="mt-4 space-y-3">
            {snapshots.map((snap) => (
              <li
                key={snap.id}
                className="flex flex-col gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-sm font-bold text-[var(--text-primary)] break-words">
                      {snap.personaName}
                    </span>
                    <span className="rounded-md bg-[var(--accent-emerald-soft)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--accent-positive)] tabular-nums">
                      {snap.currency}
                    </span>
                    <span className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                      {getSnapshotReasonLabel(snap.reason, lang)}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)]">
                    <span>{getSnapshotTransactionCountLabel(snap.transactionCount, lang)}</span>{' '}
                    · <span>{formatSnapshotTimestamp(snap.createdAtIso, lang, profile.region)}</span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setLocalFileFeedback(null);
                    onClearRestoreNotice?.();
                    onRequestRestoreSnapshot(snap);
                  }}
                  className="fm-btn-secondary inline-flex min-h-[40px] w-full shrink-0 items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold sm:w-auto"
                >
                  <RotateCcw className="h-3.5 w-3.5 text-[var(--accent-emerald)]" aria-hidden="true" />
                  <span>{lang === 'es' ? 'Restaurar' : 'Restore'}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {confirmWipe && createPortal((
        <div
          ref={wipeDialogRef}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="wipe-confirm-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setConfirmWipe(false);
            }
          }}
        >
          <div className="max-h-[90dvh] w-full max-w-sm overflow-y-auto overscroll-contain rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 shadow-2xl">
            <h2 id="wipe-confirm-title" className="font-display text-lg font-semibold">
              {lang === 'es' ? '¿Borrar tus datos de este equipo?' : 'Erase your data from this device?'}
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
              {lang === 'es'
                ? 'Se eliminará tu perfil y tus movimientos guardados en este navegador y volverás a la pantalla inicial.'
                : 'This removes your saved profile and entries from this browser and returns you to the start screen.'}
            </p>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setConfirmWipe(false)}
                className="min-h-[40px] rounded-lg border border-[var(--border-hairline)] px-4 py-2 text-xs font-medium"
              >
                {lang === 'es' ? 'Cancelar' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmWipe(false);
                  onWipeAllData();
                }}
                className="min-h-[40px] rounded-lg bg-[var(--accent-terracotta)] px-4 py-2 text-xs font-semibold text-[var(--btn-primary-text)]"
              >
                {lang === 'es' ? 'Sí, borrar todo' : 'Yes, erase all'}
              </button>
            </div>
          </div>
        </div>
      ), document.body)}
    </div>
  );
};
