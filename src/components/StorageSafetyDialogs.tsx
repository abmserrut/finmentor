import React, {useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {AlertTriangle, CheckCircle2, Download, History, RefreshCw, ShieldAlert, X} from 'lucide-react';
import type {AppState, LanguageCode} from '../types/finance';
import type {PersonaPreset} from '../services/personasData';
import type {StateSnapshot} from '../services/storageService';
import {getProfileDisplayName} from '../services/i18nService';
import {
  formatSnapshotTimestamp,
  getSnapshotTransactionCountLabel,
  getStorageAlertCopy,
  type StorageAlert,
} from '../services/storageDiagnostics';
import {useDialog} from '../hooks/useDialog';

interface StorageAlertBannerProps {
  alert: StorageAlert | null;
  lang: LanguageCode;
  canDownloadBackup: boolean;
  onRetry?: () => void;
  onDownloadBackup?: () => void;
  onDismiss: () => void;
}

export const StorageAlertBanner: React.FC<StorageAlertBannerProps> = ({
  alert,
  lang,
  canDownloadBackup,
  onRetry,
  onDownloadBackup,
  onDismiss,
}) => {
  if (!alert) return null;

  const copy = getStorageAlertCopy(alert.kind, lang);

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="mb-4 rounded-2xl border border-[var(--accent-terracotta)]/45 bg-[var(--accent-terracotta-soft)] p-4 text-xs text-[var(--text-primary)] shadow-sm"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-terracotta)]"
            aria-hidden="true"
          />
          <div className="min-w-0 space-y-1">
            <p className="font-display text-sm font-bold text-[var(--text-primary)]">
              {copy.title}
            </p>
            <p className="leading-relaxed text-[var(--text-secondary)]">{copy.description}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          aria-label={lang === 'es' ? 'Cerrar aviso de almacenamiento' : 'Dismiss storage notice'}
          className="inline-flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]/70 hover:text-[var(--text-primary)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {alert.retryAction && copy.retryLabel && onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[var(--accent-terracotta)] px-3.5 py-1.5 text-xs font-semibold text-[var(--btn-primary-text)] hover:opacity-90"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{copy.retryLabel}</span>
          </button>
        )}

        {canDownloadBackup && onDownloadBackup && (
          <button
            type="button"
            onClick={onDownloadBackup}
            className="fm-btn-secondary inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold"
          >
            <Download className="h-3.5 w-3.5 text-[var(--accent-emerald)]" aria-hidden="true" />
            <span>
              {lang === 'es' ? 'Descargar archivo de respaldo' : 'Download backup file'}
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={onDismiss}
          className="inline-flex min-h-[38px] items-center rounded-xl border border-[var(--border-control)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          {lang === 'es' ? 'Entendido' : 'Dismiss'}
        </button>
      </div>
    </div>
  );
};

export type PendingOverwriteAction =
  | {kind: 'persona_switch'; preset: PersonaPreset}
  | {kind: 'restore_json'; nextState: AppState; exportedAt?: string}
  | {kind: 'restore_snapshot'; snapshot: StateSnapshot};

interface WorkspaceConfirmModalProps {
  isOpen: boolean;
  action: PendingOverwriteAction | null;
  currentState: AppState | null;
  lang: LanguageCode;
  busy?: boolean;
  onDownloadBackup: () => void;
  onConfirm: () => void;
  onConfirmWithoutSave?: () => void;
  onCancel: () => void;
}

export const WorkspaceConfirmModal: React.FC<WorkspaceConfirmModalProps> = ({
  isOpen,
  action,
  currentState,
  lang,
  busy = false,
  onDownloadBackup,
  onConfirm,
  onConfirmWithoutSave,
  onCancel,
}) => {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);
  const [backupDownloaded, setBackupDownloaded] = useState(false);
  useDialog({
    dialogRef,
    isOpen: isOpen && Boolean(action && currentState),
    onClose: onCancel,
    closeOnEscape: !busy,
    initialFocusRef: cancelBtnRef,
  });

  useEffect(() => {
    setBackupDownloaded(false);
  }, [isOpen, action]);

  if (!isOpen || !action || !currentState) return null;

  const currentProfileName = getProfileDisplayName(currentState.profile, lang);
  const currentTxCount = currentState.transactions.length;
  const region = currentState.profile.region;

  const getModalCopy = () => {
    switch (action.kind) {
      case 'persona_switch':
        return {
          title:
            lang === 'es'
              ? `¿Reemplazar tu espacio por "${action.preset.name.es}"?`
              : `Replace your workspace with "${action.preset.name.en}"?`,
          lead:
            lang === 'es'
              ? 'Vas a cargar un perfil de ejemplo sobre tu espacio actual.'
              : 'You are about to load an example profile over your current workspace.',
          confirmLabel:
            lang === 'es' ? 'Guardar punto y continuar' : 'Save restore point and continue',
        };
      case 'restore_json': {
        const targetName = getProfileDisplayName(action.nextState.profile, lang);
        const exportedNote = action.exportedAt
          ? formatSnapshotTimestamp(action.exportedAt, lang, region)
          : null;
        return {
          title:
            lang === 'es'
              ? '¿Restaurar archivo de respaldo?'
              : 'Restore backup file?',
          lead:
            lang === 'es'
              ? `Se cargará "${targetName}" (${getSnapshotTransactionCountLabel(action.nextState.transactions.length, lang)}, ${action.nextState.profile.currency})${exportedNote ? ` · exportado el ${exportedNote}` : ''}.`
              : `This loads "${targetName}" (${getSnapshotTransactionCountLabel(action.nextState.transactions.length, lang)}, ${action.nextState.profile.currency})${exportedNote ? ` · exported ${exportedNote}` : ''}.`,
          confirmLabel:
            lang === 'es' ? 'Guardar punto y continuar' : 'Save restore point and continue',
        };
      }
      case 'restore_snapshot':
        return {
          title:
            lang === 'es'
              ? '¿Restaurar punto de guardado local?'
              : 'Restore local restore point?',
          lead:
            lang === 'es'
              ? `Volverás al estado "${action.snapshot.personaName}" (${getSnapshotTransactionCountLabel(action.snapshot.transactionCount, lang)}, ${action.snapshot.currency}) del ${formatSnapshotTimestamp(action.snapshot.createdAtIso, lang, region)}.`
              : `You will restore "${action.snapshot.personaName}" (${getSnapshotTransactionCountLabel(action.snapshot.transactionCount, lang)}, ${action.snapshot.currency}) from ${formatSnapshotTimestamp(action.snapshot.createdAtIso, lang, region)}.`,
          confirmLabel:
            lang === 'es' ? 'Guardar punto y continuar' : 'Save restore point and continue',
        };
    }
  };

  const modalCopy = getModalCopy();

  return createPortal((
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) {
          onCancel();
        }
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="workspace-overwrite-title"
        aria-describedby="workspace-overwrite-desc"
        className="max-h-[90vh] w-full max-w-md overflow-y-auto overscroll-contain rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-2xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2 text-xs font-semibold text-[var(--accent-ochre)]">
            <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {lang === 'es' ? 'Confirmación de seguridad' : 'Safety confirmation'}
            </span>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            aria-label={lang === 'es' ? 'Cerrar diálogo' : 'Close dialog'}
            className="inline-flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <h2
          id="workspace-overwrite-title"
          className="mt-2 font-display text-lg font-bold leading-snug text-[var(--text-primary)] break-words"
        >
          {modalCopy.title}
        </h2>

        <p
          id="workspace-overwrite-desc"
          className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)] break-words"
        >
          {modalCopy.lead}
        </p>

        <div className="mt-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 text-xs">
          <p className="font-semibold text-[var(--text-primary)]">
            {lang === 'es' ? 'Espacio actual que será reemplazado:' : 'Current workspace to be replaced:'}
          </p>
          <p className="mt-1 text-[var(--text-secondary)] break-words">
            <span className="font-medium text-[var(--text-primary)]">{currentProfileName}</span> ·{' '}
            <span className="font-mono tabular-nums">{currentState.profile.currency}</span> ·{' '}
            <span className="font-mono tabular-nums">
              {currentTxCount} {lang === 'es' ? 'movimientos' : 'transactions'}
            </span>
          </p>
          <div className="mt-2.5 flex items-start gap-2 rounded-lg bg-[var(--accent-emerald-soft)] p-2.5 text-[11px] leading-relaxed text-[var(--accent-positive)]">
            <History className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {lang === 'es'
                ? 'Puedes guardar un punto local de este espacio antes de continuar, o seguir sin guardarlo.'
                : 'You can save a local restore point for this workspace before continuing, or continue without saving it.'}
            </span>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-[11px] text-[var(--text-secondary)]">
              {lang === 'es'
                ? '¿Prefieres guardar un archivo en tu equipo?'
                : 'Want a file copy on your device too?'}
            </span>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                onDownloadBackup();
                setBackupDownloaded(true);
              }}
              className="fm-btn-secondary inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
            >
              {backupDownloaded ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5 text-[var(--accent-positive)]" aria-hidden="true" />
                  <span>{lang === 'es' ? 'Copia descargada' : 'Backup downloaded'}</span>
                </>
              ) : (
                <>
                  <Download className="h-3.5 w-3.5 text-[var(--accent-emerald)]" aria-hidden="true" />
                  <span>{lang === 'es' ? 'Descargar archivo de respaldo' : 'Download backup file'}</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            ref={cancelBtnRef}
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="fm-btn-secondary min-h-[44px] w-full rounded-xl px-4 py-2 text-xs font-semibold sm:w-auto disabled:opacity-50"
          >
            {lang === 'es' ? 'Cancelar' : 'Cancel'}
          </button>
          {onConfirmWithoutSave && (
            <button
              type="button"
              disabled={busy}
              onClick={onConfirmWithoutSave}
              className="fm-btn-secondary min-h-[44px] w-full rounded-xl px-4 py-2 text-xs font-semibold sm:w-auto disabled:opacity-50"
            >
              {lang === 'es' ? 'Continuar sin guardar' : 'Continue without saving'}
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className="fm-btn-gradient min-h-[44px] w-full rounded-xl px-4 py-2 text-xs font-semibold sm:w-auto disabled:opacity-60"
          >
            {busy
              ? lang === 'es'
                ? 'Guardando punto de guardado...'
                : 'Saving restore point...'
              : modalCopy.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  ), document.body);
};
