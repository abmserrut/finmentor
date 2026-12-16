import type {LanguageCode} from '../types/finance';
import {sanitizeTutorNote, type TutorSavedNote} from './tutorSessionService';

export const TUTOR_NOTES_DB_NAME = 'finmentor_notes_v1';
export const MAX_TUTOR_VAULT_NOTES = 1000;

export type TutorNotesFilter = 'all' | 'pinned' | 'note' | 'plan';
export type TutorNotesErrorCode = 'limit_reached' | 'storage_failed';

export function getTutorNotesErrorCopy(code: TutorNotesErrorCode, lang: LanguageCode): string {
  if (code === 'limit_reached') {
    return lang === 'es'
      ? 'Alcanzaste el límite de 1000 notas guardadas. Elimina alguna para crear otra.'
      : 'You reached the limit of 1000 saved notes. Delete one to create another.';
  }
  return lang === 'es'
    ? 'No pudimos guardar el cambio en este dispositivo. Inténtalo de nuevo.'
    : 'We could not save this change on this device. Please try again.';
}

const DATABASE_VERSION = 1;
const STORE_NAME = 'notes';

function noteTimestamp(note: TutorSavedNote): number {
  const value = Date.parse(note.updatedAtIso ?? note.createdAtIso);
  return Number.isFinite(value) ? value : 0;
}

function createdTimestamp(note: TutorSavedNote): number {
  const value = Date.parse(note.createdAtIso);
  return Number.isFinite(value) ? value : 0;
}

export function sortTutorNotes(notes: readonly TutorSavedNote[]): TutorSavedNote[] {
  return [...notes].sort((left, right) => {
    const leftPinned = left.pinned === true ? 1 : 0;
    const rightPinned = right.pinned === true ? 1 : 0;
    if (leftPinned !== rightPinned) return rightPinned - leftPinned;

    const updatedDelta = noteTimestamp(right) - noteTimestamp(left);
    if (updatedDelta !== 0) return updatedDelta;

    const createdDelta = createdTimestamp(right) - createdTimestamp(left);
    if (createdDelta !== 0) return createdDelta;

    if (left.id === right.id) return 0;
    return left.id < right.id ? -1 : 1;
  });
}

function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function filterTutorNotes(
  notes: readonly TutorSavedNote[],
  query: string,
  filter: TutorNotesFilter,
): TutorSavedNote[] {
  const tokens = normalizeSearchText(query).trim().split(/\s+/).filter((token) => token.length > 0);
  const filtered = notes.filter((note) => {
    if (filter === 'pinned' && note.pinned !== true) return false;
    if (filter === 'note' && note.kind !== 'note') return false;
    if (filter === 'plan' && note.kind !== 'plan') return false;
    if (tokens.length === 0) return true;
    const title = normalizeSearchText(note.title);
    const body = normalizeSearchText(note.body);
    return tokens.every((token) => title.includes(token) || body.includes(token));
  });
  return sortTutorNotes(filtered);
}

export function planTutorNotesMigration(
  vaultNotes: readonly TutorSavedNote[],
  legacyNotes: readonly TutorSavedNote[],
): {notes: TutorSavedNote[]; toInsert: TutorSavedNote[]} {
  const cleanVault = vaultNotes
    .map((note) => sanitizeTutorNote(note))
    .filter((note): note is TutorSavedNote => note !== null);
  const vaultIds = new Set(cleanVault.map((note) => note.id));
  const remaining = Math.max(0, MAX_TUTOR_VAULT_NOTES - cleanVault.length);
  const seenLegacy = new Set<string>();
  const legacyCandidates = legacyNotes
    .map((note) => sanitizeTutorNote(note))
    .filter((note): note is TutorSavedNote => {
      if (!note || vaultIds.has(note.id) || seenLegacy.has(note.id)) return false;
      seenLegacy.add(note.id);
      return true;
    });
  const toInsert = sortTutorNotes(legacyCandidates).slice(0, remaining);
  return {
    notes: sortTutorNotes([...cleanVault, ...toInsert]),
    toInsert,
  };
}

export function mergeTutorNotes(
  primary: readonly TutorSavedNote[],
  secondary: readonly TutorSavedNote[],
  maxNotes: number = MAX_TUTOR_VAULT_NOTES,
): TutorSavedNote[] {
  const seen = new Set<string>();
  const merged: TutorSavedNote[] = [];
  for (const source of [primary, secondary]) {
    for (const candidate of source) {
      const clean = sanitizeTutorNote(candidate);
      if (!clean || seen.has(clean.id)) continue;
      seen.add(clean.id);
      merged.push(clean);
    }
  }
  const limit = Number.isFinite(maxNotes) && maxNotes > 0 ? Math.floor(maxNotes) : 0;
  return sortTutorNotes(merged).slice(0, limit);
}

export function exportTutorNotesMarkdown(
  notes: readonly TutorSavedNote[],
  lang: LanguageCode,
): string {
  const isSpanish = lang === 'es';
  const lines: string[] = [isSpanish ? '# Notas del Tutor' : '# Tutor notes', ''];
  const cleanNotes = notes
    .map((note) => sanitizeTutorNote(note))
    .filter((note): note is TutorSavedNote => note !== null);

  if (cleanNotes.length === 0) {
    lines.push(isSpanish ? 'No hay notas guardadas.' : 'No saved notes yet.');
    return `${lines.join('\n')}\n`;
  }

  cleanNotes.forEach((note, index) => {
    if (index > 0) lines.push('');
    const kindLabel = note.kind === 'plan' ? 'Plan' : isSpanish ? 'Nota' : 'Note';
    const labels = [kindLabel];
    if (note.pinned === true) labels.push(isSpanish ? 'Fijada' : 'Pinned');
    labels.push(note.createdAtIso.slice(0, 10));
    lines.push(`## ${note.title}`);
    lines.push('');
    lines.push(labels.join(' | '));
    lines.push('');
    lines.push(note.body);
  });

  return `${lines.join('\n')}\n`;
}

export function isTutorNotesVaultAvailable(): boolean {
  return typeof indexedDB !== 'undefined';
}

function openDatabase(): Promise<IDBDatabase> {
  if (!isTutorNotesVaultAvailable()) {
    return Promise.reject(new Error('Tutor notes storage is unavailable.'));
  }

  return new Promise((resolve, reject) => {
    let settled = false;
    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(TUTOR_NOTES_DB_NAME, DATABASE_VERSION);
    } catch {
      reject(new Error('Tutor notes storage is unavailable.'));
      return;
    }

    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, {keyPath: 'id'});
      }
    };
    request.onsuccess = () => {
      const database = request.result;
      database.onversionchange = () => database.close();
      if (settled) {
        database.close();
        return;
      }
      settled = true;
      resolve(database);
    };
    request.onerror = () => {
      if (settled) return;
      settled = true;
      reject(new Error('Tutor notes storage is unavailable.'));
    };
    request.onblocked = () => {
      if (settled) return;
      settled = true;
      reject(new Error('Tutor notes storage is unavailable.'));
    };
  });
}

function runStoreOperation<T>(
  database: IDBDatabase,
  mode: IDBTransactionMode,
  operation: (
    store: IDBObjectStore,
    complete: (value: T) => void,
    fail: (error: unknown) => void,
  ) => void,
): Promise<T> {
  return new Promise((resolve, reject) => {
    let transaction: IDBTransaction;
    try {
      transaction = database.transaction(STORE_NAME, mode);
    } catch (error) {
      reject(error);
      return;
    }

    let result: T;
    let hasResult = false;
    let operationError: unknown = null;
    transaction.oncomplete = () => {
      if (operationError) reject(operationError);
      else if (hasResult) resolve(result);
      else reject(new Error('Tutor notes storage operation failed.'));
    };
    transaction.onerror = () => {
      reject(operationError ?? transaction.error ?? new Error('Tutor notes storage operation failed.'));
    };
    transaction.onabort = () => {
      reject(operationError ?? transaction.error ?? new Error('Tutor notes storage operation failed.'));
    };

    try {
      operation(
        transaction.objectStore(STORE_NAME),
        (value) => {
          result = value;
          hasResult = true;
        },
        (error) => {
          operationError = error;
        },
      );
    } catch (error) {
      operationError = error;
      try {
        transaction.abort();
      } catch {
        reject(error);
      }
    }
  });
}

async function withStore<T>(
  mode: IDBTransactionMode,
  operation: (
    store: IDBObjectStore,
    complete: (value: T) => void,
    fail: (error: unknown) => void,
  ) => void,
): Promise<T> {
  const database = await openDatabase();
  try {
    return await runStoreOperation(database, mode, operation);
  } finally {
    database.close();
  }
}

export async function listTutorNotes(): Promise<TutorSavedNote[]> {
  if (!isTutorNotesVaultAvailable()) return [];
  return withStore('readonly', (store, complete) => {
    const request = store.getAll();
    request.onsuccess = () => {
      const notes = (request.result as unknown[])
        .map(sanitizeTutorNote)
        .filter((note): note is TutorSavedNote => note !== null);
      complete(sortTutorNotes(notes));
    };
  });
}

export async function putTutorNote(
  note: TutorSavedNote,
): Promise<{saved: TutorSavedNote} | {error: 'invalid' | 'limit_reached'}> {
  const saved = sanitizeTutorNote(note);
  if (!saved) return {error: 'invalid'};

  return withStore<{saved: TutorSavedNote} | {error: 'invalid' | 'limit_reached'}>(
    'readwrite',
    (store, complete) => {
      const getRequest = store.get(saved.id);
      getRequest.onsuccess = () => {
        if (getRequest.result !== undefined) {
          store.put(saved);
          complete({saved});
          return;
        }
        const countRequest = store.count();
        countRequest.onsuccess = () => {
          if (countRequest.result >= MAX_TUTOR_VAULT_NOTES) {
            complete({error: 'limit_reached'});
            return;
          }
          store.put(saved);
          complete({saved});
        };
      };
    },
  );
}

export async function deleteTutorNote(id: string): Promise<void> {
  return withStore<void>('readwrite', (store, complete) => {
    store.delete(id);
    complete(undefined);
  });
}

export async function clearAllTutorNotes(): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  return withStore<void>('readwrite', (store, complete) => {
    store.clear();
    complete(undefined);
  });
}

export async function migrateLegacyTutorNotes(
  legacyNotes: readonly TutorSavedNote[],
): Promise<{notes: TutorSavedNote[]; migrated: boolean; usedVault: boolean}> {
  if (!isTutorNotesVaultAvailable()) {
    return {notes: sortTutorNotes(legacyNotes), migrated: false, usedVault: false};
  }

  const database = await openDatabase();
  try {
    return await runStoreOperation<{notes: TutorSavedNote[]; migrated: boolean; usedVault: boolean}>(
      database,
      'readwrite',
      (store, complete, fail) => {
        const request = store.getAll();
        request.onsuccess = () => {
          try {
            const vaultNotes = (request.result as unknown[])
              .map(sanitizeTutorNote)
              .filter((note): note is TutorSavedNote => note !== null);
            const planned = planTutorNotesMigration(vaultNotes, legacyNotes);
            for (const note of planned.toInsert) {
              store.put(note);
            }
            complete({
              notes: planned.notes,
              migrated: legacyNotes.length > 0,
              usedVault: true,
            });
          } catch (error) {
            fail(error);
          }
        };
      },
    );
  } finally {
    database.close();
  }
}
