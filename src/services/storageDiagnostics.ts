import type {AppState, LanguageCode} from '../types/finance';
import type {
  BackupErrorCode,
  SnapshotReason,
  StoragePersistenceError,
} from './storageService';

export type StorageAlertKind =
  | 'corrupt_data'
  | 'storage_unavailable'
  | StoragePersistenceError['code'];

export interface StorageAlert {
  kind: StorageAlertKind;
  detail?: string;
  retryAction?: 'reload' | 'save' | 'wipe';
  pendingState?: AppState;
}

export interface StorageAlertCopy {
  title: string;
  description: string;
  retryLabel?: string;
}

/**
 * Determines whether the current workspace contains user or demo data that
 * should trigger an automatic snapshot and explicit confirmation before replacement.
 */
export function hasExistingWorkspaceData(state: AppState | null): boolean {
  if (!state) return false;
  return (
    state.transactions.length > 0 ||
    state.debts.length > 0 ||
    state.subscriptions.length > 0 ||
    state.profile.incomePerCycle > 0 ||
    state.profile.liquidSavings > 0 ||
    state.activePersonaId === 'custom' ||
    Object.keys(state.challengeProgress).length > 0 ||
    state.completedMicroMissions.length > 0
  );
}

/**
 * Returns bilingual diagnostic banner copy for storage load, save, snapshot, and wipe errors.
 */
export function getStorageAlertCopy(kind: StorageAlertKind, lang: LanguageCode): StorageAlertCopy {
  if (lang === 'es') {
    switch (kind) {
      case 'corrupt_data':
        return {
          title: 'Datos locales dañados o ilegibles',
          description:
            'No pudimos leer tu espacio guardado porque el formato local está dañado. Puedes reintentar la lectura, restaurar una copia JSON en Privacidad o iniciar un perfil nuevo.',
          retryLabel: 'Reintentar lectura',
        };
      case 'storage_unavailable':
        return {
          title: 'Almacenamiento local no disponible',
          description:
            'Este navegador bloqueó o no tiene disponible el almacenamiento local (IndexedDB / localStorage). Tus cambios actuales no quedarán guardados al cerrar la pestaña.',
          retryLabel: 'Reintentar acceso',
        };
      case 'save_failed':
        return {
          title: 'No pudimos guardar tus últimos cambios',
          description:
            'El almacenamiento local rechazó la escritura (espacio lleno o modo restringido). Descarga una copia JSON para no perder tu progreso y reintenta.',
          retryLabel: 'Reintentar guardado',
        };
      case 'wipe_failed':
        return {
          title: 'No se pudo completar el borrado local',
          description:
            'Parte del almacenamiento del navegador impidió borrar los datos. Tus datos siguen visibles por seguridad; reintenta el borrado.',
          retryLabel: 'Reintentar borrado',
        };
      case 'snapshot_failed':
        return {
          title: 'No pudimos guardar la instantánea previa',
          description:
            'No se pudo crear el respaldo automático en este navegador. Descarga una copia JSON manualmente antes de continuar.',
        };
    }
  }

  switch (kind) {
    case 'corrupt_data':
      return {
        title: 'Local workspace data is unreadable',
        description:
          'We could not load your saved workspace because the stored format is corrupted. You can retry loading, restore a JSON backup in Privacy, or start fresh.',
        retryLabel: 'Retry load',
      };
    case 'storage_unavailable':
      return {
        title: 'Local browser storage is unavailable',
        description:
          'This browser has blocked or disabled local storage (IndexedDB / localStorage). Changes made now will not persist after closing this tab.',
        retryLabel: 'Retry access',
      };
    case 'save_failed':
      return {
        title: 'Could not save your latest changes',
        description:
          'Local storage rejected the write (full quota or restricted mode). Download a JSON backup right away so you do not lose changes, then retry.',
        retryLabel: 'Retry save',
      };
    case 'wipe_failed':
      return {
        title: 'Could not complete local data wipe',
        description:
          'Browser storage blocked part of the deletion. Your current workspace remains open so nothing is misrepresented; please retry.',
        retryLabel: 'Retry wipe',
      };
    case 'snapshot_failed':
      return {
        title: 'Could not save automatic snapshot',
        description:
          'We could not create the local safety snapshot in this browser. Download a JSON backup manually before continuing.',
      };
  }
}

/**
 * Maps every BackupErrorCode from parseBackupJson to a clear, actionable ES/EN message.
 */
export function getBackupErrorMessage(errorCode: BackupErrorCode, lang: LanguageCode): string {
  if (lang === 'es') {
    switch (errorCode) {
      case 'empty':
        return 'El archivo de respaldo está vacío. Selecciona un archivo .json exportado desde FinMentor.';
      case 'too_large':
        return 'El archivo supera el límite máximo de 5 MB permitido para copias de seguridad.';
      case 'invalid_json':
        return 'El archivo no tiene formato JSON válido. Verifica que no esté incompleto o dañado.';
      case 'unsupported_schema':
        return 'Versión de esquema no compatible. Este archivo corresponde a una versión que esta app no soporta.';
      case 'invalid_state':
        return 'El archivo JSON no contiene una estructura válida de perfil FinMentor.';
    }
  }

  switch (errorCode) {
    case 'empty':
      return 'The selected backup file is empty. Please choose a .json file exported from FinMentor.';
    case 'too_large':
      return 'The selected file exceeds the maximum 5 MB backup limit.';
    case 'invalid_json':
      return 'The file does not contain valid JSON. Check that it is not truncated or corrupted.';
    case 'unsupported_schema':
      return 'Unsupported backup schema version. This file belongs to an incompatible version.';
    case 'invalid_state':
      return 'The JSON file does not match a valid FinMentor workspace profile.';
  }
}

/**
 * Returns a localized human-readable label for each automatic snapshot trigger reason.
 */
export function getSnapshotReasonLabel(reason: SnapshotReason, lang: LanguageCode): string {
  if (lang === 'es') {
    switch (reason) {
      case 'persona_switch':
        return 'Cambio de perfil';
      case 'start_blank':
        return 'Empezar en blanco';
      case 'before_restore':
        return 'Antes de restaurar';
      case 'manual':
        return 'Manual';
    }
  }

  switch (reason) {
    case 'persona_switch':
      return 'Profile switch';
    case 'start_blank':
      return 'Start from scratch';
    case 'before_restore':
      return 'Before restore';
    case 'manual':
      return 'Manual';
  }
}

/**
 * Formats an ISO timestamp using the active UI language without throwing on invalid input.
 */
export function formatSnapshotTimestamp(iso: string, lang: LanguageCode): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return iso;
  }
  try {
    return new Intl.DateTimeFormat(lang === 'es' ? 'es-PA' : 'en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(parsed);
  } catch {
    return parsed.toISOString().slice(0, 16).replace('T', ' ');
  }
}

/**
 * Builds a local-date backup filename in ES or EN.
 */
export function buildBackupFilename(lang: LanguageCode, now: Date = new Date()): string {
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const prefix = lang === 'es' ? 'finmentor-respaldo' : 'finmentor-backup';
  return `${prefix}-${yyyy}-${mm}-${dd}.json`;
}
