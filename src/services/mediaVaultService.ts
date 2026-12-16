import type {LanguageCode} from '../types/finance';

export type MediaScope = 'profile' | 'budget' | 'tutor';
export type MediaKind = 'image' | 'audio' | 'video';

export interface MediaAttachmentRecord {
  id: string;
  scope: MediaScope;
  kind: MediaKind;
  title: string;
  note: string;
  mimeType: string;
  sizeBytes: number;
  fileName: string;
  trimStartSec?: number;
  trimEndSec?: number;
  durationSec?: number;
  width?: number;
  height?: number;
  createdAtIso: string;
  updatedAtIso: string;
  blob: Blob;
}

export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export const MAX_AUDIO_BYTES = 15 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 25 * 1024 * 1024;
export const MAX_ATTACHMENTS_PER_SCOPE = 20;
export const MAX_TITLE_LENGTH = 80;
export const MAX_NOTE_LENGTH = 400;

const DATABASE_NAME = 'finmentor_media_v1';
const DATABASE_VERSION = 1;
const STORE_NAME = 'attachments';
const MEDIA_SCOPES: MediaScope[] = ['profile', 'budget', 'tutor'];
const MEDIA_KINDS: MediaKind[] = ['image', 'audio', 'video'];

const MIME_KIND: Record<string, MediaKind> = {
  'image/png': 'image',
  'image/jpeg': 'image',
  'image/webp': 'image',
  'audio/mpeg': 'audio',
  'audio/mp4': 'audio',
  'audio/wav': 'audio',
  'audio/webm': 'audio',
  'audio/ogg': 'audio',
  'video/mp4': 'video',
  'video/webm': 'video',
  'video/quicktime': 'video',
};

const MAX_BYTES_BY_KIND: Record<MediaKind, number> = {
  image: MAX_IMAGE_BYTES,
  audio: MAX_AUDIO_BYTES,
  video: MAX_VIDEO_BYTES,
};

const EXTENSION_MIME: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  mp3: 'audio/mpeg',
  mpeg: 'audio/mpeg',
  m4a: 'audio/mp4',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  oga: 'audio/ogg',
  mp4: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
  qt: 'video/quicktime',
};

export type MediaValidationErrorCode = 'empty_file' | 'unsupported_type' | 'file_too_large';

export type MediaFileValidation =
  | {ok: true; kind: MediaKind; mimeType: string}
  | {ok: false; code: MediaValidationErrorCode; maxBytes?: number};

export type MediaVaultErrorCode =
  | MediaValidationErrorCode
  | 'scope_limit_reached'
  | 'not_found'
  | 'unavailable'
  | 'storage_error';

export class MediaVaultError extends Error {
  readonly code: MediaVaultErrorCode;

  constructor(code: MediaVaultErrorCode, message?: string) {
    super(message ?? mediaVaultErrorMessage(code));
    this.name = 'MediaVaultError';
    this.code = code;
  }
}

export interface SaveMediaAttachmentInput {
  scope: MediaScope;
  blob: Blob;
  fileName: string;
  title?: string;
  note?: string;
  trimStartSec?: number | null;
  trimEndSec?: number | null;
  durationSec?: number | null;
  width?: number | null;
  height?: number | null;
}

export interface UpdateMediaAttachmentPatch {
  blob?: Blob;
  fileName?: string;
  title?: string;
  note?: string;
  trimStartSec?: number | null;
  trimEndSec?: number | null;
  durationSec?: number | null;
  width?: number | null;
  height?: number | null;
}

function mediaVaultErrorMessage(code: MediaVaultErrorCode): string {
  switch (code) {
    case 'empty_file': return 'The selected file is empty.';
    case 'unsupported_type': return 'This file type is not supported.';
    case 'file_too_large': return 'This file exceeds its size limit.';
    case 'scope_limit_reached': return 'This section has reached its attachment limit.';
    case 'not_found': return 'The attachment could not be found.';
    case 'unavailable': return 'Local media storage is unavailable.';
    case 'storage_error': return 'Local media storage could not complete the request.';
  }
}

function safeExtension(fileName: string): string {
  const basename = String(fileName ?? '').replace(/\\/g, '/').split('/').pop() ?? '';
  const dot = basename.lastIndexOf('.');
  return dot >= 0 ? basename.slice(dot + 1).trim().toLowerCase() : '';
}

export function validateMediaFile(file: {name: string; type: string; size: number}): MediaFileValidation {
  if (!Number.isFinite(file.size) || file.size <= 0) return {ok: false, code: 'empty_file'};

  let mimeType = String(file.type ?? '').trim().toLowerCase();
  if (!mimeType) mimeType = EXTENSION_MIME[safeExtension(file.name)] ?? '';
  const kind = MIME_KIND[mimeType];
  if (!kind) return {ok: false, code: 'unsupported_type'};

  const maxBytes = MAX_BYTES_BY_KIND[kind];
  if (file.size > maxBytes) return {ok: false, code: 'file_too_large', maxBytes};
  return {ok: true, kind, mimeType};
}

function cleanText(raw: string, maxLength: number, allowNewLines: boolean): string {
  const normalized = String(raw ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(allowNewLines
      ? /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g
      : /[\u0000-\u001F\u007F]/g, allowNewLines ? '' : ' ')
    .replace(allowNewLines ? /[\t ]+/g : /\s+/g, ' ')
    .trim();
  return Array.from(normalized).slice(0, maxLength).join('');
}

function cleanFileName(fileName: string): string {
  const basename = String(fileName ?? '').replace(/\\/g, '/').split('/').pop() ?? '';
  return cleanText(basename, 180, false) || 'attachment';
}

export function sanitizeMediaTitle(raw: string, fallbackName: string): string {
  const title = cleanText(raw, MAX_TITLE_LENGTH, false);
  if (title) return title;
  const fallbackBase = cleanFileName(fallbackName).replace(/\.[^.]+$/, '');
  return Array.from(fallbackBase || 'Attachment').slice(0, MAX_TITLE_LENGTH).join('');
}

export function sanitizeMediaNote(raw: string): string {
  return cleanText(raw, MAX_NOTE_LENGTH, true);
}

function optionalSeconds(value: number | null | undefined): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined;
}

export function sanitizeTrimRange(
  startSec?: number | null,
  endSec?: number | null,
  durationSec?: number | null,
): {trimStartSec?: number; trimEndSec?: number} {
  const duration = typeof durationSec === 'number' && Number.isFinite(durationSec) && durationSec > 0
    ? durationSec
    : undefined;
  const start = optionalSeconds(startSec);
  const end = optionalSeconds(endSec);
  const trimStartSec = start === undefined ? undefined : duration === undefined ? start : Math.min(start, duration);
  const trimEndSec = end === undefined ? undefined : duration === undefined ? end : Math.min(end, duration);

  if (trimStartSec !== undefined && trimEndSec !== undefined && trimEndSec <= trimStartSec) return {};
  return {
    ...(trimStartSec === undefined ? {} : {trimStartSec}),
    ...(trimEndSec === undefined ? {} : {trimEndSec}),
  };
}

export function formatMediaSize(bytes: number, lang: LanguageCode): string {
  const safeBytes = Number.isFinite(bytes) && bytes > 0 ? bytes : 0;
  const locale = lang === 'es' ? 'es' : 'en';
  if (safeBytes < 1024) return `${Math.round(safeBytes)} B`;
  if (safeBytes < 1024 * 1024) {
    return `${new Intl.NumberFormat(locale, {maximumFractionDigits: 1}).format(safeBytes / 1024)} KB`;
  }
  return `${new Intl.NumberFormat(locale, {maximumFractionDigits: 1}).format(safeBytes / (1024 * 1024))} MB`;
}

export function formatMediaSeconds(seconds: number): string {
  const safeSeconds = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  const minutes = Math.floor(safeSeconds / 60);
  const remainder = safeSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`;
}

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new MediaVaultError('unavailable'));
  }

  return new Promise((resolve, reject) => {
    let settled = false;
    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    } catch {
      reject(new MediaVaultError('unavailable'));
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
      reject(new MediaVaultError('unavailable'));
    };
    request.onblocked = () => {
      if (settled) return;
      settled = true;
      reject(new MediaVaultError('unavailable'));
    };
  });
}

function runStoreOperation<T>(
  database: IDBDatabase,
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore, complete: (value: T) => void, fail: (error: MediaVaultError) => void) => void,
): Promise<T> {
  return new Promise((resolve, reject) => {
    let transaction: IDBTransaction;
    try {
      transaction = database.transaction(STORE_NAME, mode);
    } catch {
      reject(new MediaVaultError('storage_error'));
      return;
    }

    let result: T;
    let hasResult = false;
    let operationError: MediaVaultError | null = null;
    transaction.oncomplete = () => {
      if (operationError) reject(operationError);
      else if (hasResult) resolve(result);
      else reject(new MediaVaultError('storage_error'));
    };
    transaction.onerror = () => {
      reject(operationError ?? new MediaVaultError('storage_error'));
    };
    transaction.onabort = () => {
      reject(operationError ?? new MediaVaultError('storage_error'));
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
    } catch {
      operationError = new MediaVaultError('storage_error');
      try { transaction.abort(); } catch { reject(operationError); }
    }
  });
}

async function withStore<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore, complete: (value: T) => void, fail: (error: MediaVaultError) => void) => void,
): Promise<T> {
  const database = await openDatabase();
  try {
    return await runStoreOperation(database, mode, operation);
  } finally {
    database.close();
  }
}

function createId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  } catch {
    // Use a local fallback when randomUUID is unavailable.
  }
  return `media_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function isoTimestamp(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 50) return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : null;
}

function optionalDimension(value: number | null | undefined): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.round(value) : undefined;
}

function normalizeRecord(value: unknown): MediaAttachmentRecord | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  if (typeof Blob === 'undefined' || !(raw.blob instanceof Blob)) return null;
  if (typeof raw.id !== 'string' || !/^[A-Za-z0-9_-]{1,100}$/.test(raw.id)) return null;
  if (!MEDIA_SCOPES.includes(raw.scope as MediaScope)) return null;

  const fileName = cleanFileName(typeof raw.fileName === 'string' ? raw.fileName : 'attachment');
  const validation = validateMediaFile({
    name: fileName,
    type: typeof raw.mimeType === 'string' ? raw.mimeType : raw.blob.type,
    size: raw.blob.size,
  });
  if (!validation.ok || !MEDIA_KINDS.includes(raw.kind as MediaKind) || validation.kind !== raw.kind) return null;
  const createdAtIso = isoTimestamp(raw.createdAtIso);
  const updatedAtIso = isoTimestamp(raw.updatedAtIso);
  if (!createdAtIso || !updatedAtIso) return null;

  const durationSec = optionalSeconds(raw.durationSec as number | undefined);
  const trim = sanitizeTrimRange(
    raw.trimStartSec as number | undefined,
    raw.trimEndSec as number | undefined,
    durationSec,
  );
  const blob = raw.blob.type === validation.mimeType
    ? raw.blob
    : raw.blob.slice(0, raw.blob.size, validation.mimeType);

  return {
    id: raw.id,
    scope: raw.scope as MediaScope,
    kind: validation.kind,
    title: sanitizeMediaTitle(typeof raw.title === 'string' ? raw.title : '', fileName),
    note: sanitizeMediaNote(typeof raw.note === 'string' ? raw.note : ''),
    mimeType: validation.mimeType,
    sizeBytes: blob.size,
    fileName,
    ...trim,
    ...(durationSec === undefined ? {} : {durationSec}),
    ...(optionalDimension(raw.width as number | undefined) === undefined ? {} : {width: optionalDimension(raw.width as number)}),
    ...(optionalDimension(raw.height as number | undefined) === undefined ? {} : {height: optionalDimension(raw.height as number)}),
    createdAtIso,
    updatedAtIso,
    blob,
  };
}

function cleanScope(scope: MediaScope): MediaScope {
  if (!MEDIA_SCOPES.includes(scope)) throw new MediaVaultError('storage_error');
  return scope;
}

function validatedBlob(blob: Blob, fileName: string): {blob: Blob; kind: MediaKind; mimeType: string} {
  const validation = validateMediaFile({name: fileName, type: blob.type, size: blob.size});
  if (!validation.ok) throw new MediaVaultError(validation.code, mediaVaultErrorMessage(validation.code));
  const normalizedBlob = blob.type === validation.mimeType
    ? blob
    : blob.slice(0, blob.size, validation.mimeType);
  return {blob: normalizedBlob, kind: validation.kind, mimeType: validation.mimeType};
}

function clampRangeField(patch: UpdateMediaAttachmentPatch, key: 'trimStartSec' | 'trimEndSec', current?: number): number | undefined {
  if (!Object.prototype.hasOwnProperty.call(patch, key)) return current;
  return optionalSeconds(patch[key]);
}

export async function listMediaAttachments(scope?: MediaScope): Promise<MediaAttachmentRecord[]> {
  const safeScope = scope === undefined ? undefined : cleanScope(scope);
  return withStore('readonly', (store, complete) => {
    const request = store.getAll();
    request.onsuccess = () => {
      const records = (request.result as unknown[])
        .map(normalizeRecord)
        .filter((record): record is MediaAttachmentRecord => record !== null)
        .filter((record) => safeScope === undefined || record.scope === safeScope)
        .sort((left, right) => Date.parse(right.createdAtIso) - Date.parse(left.createdAtIso));
      complete(records);
    };
  });
}

export async function saveMediaAttachment(input: SaveMediaAttachmentInput): Promise<MediaAttachmentRecord> {
  const scope = cleanScope(input.scope);
  const fileName = cleanFileName(input.fileName);
  const validated = validatedBlob(input.blob, fileName);
  const durationSec = optionalSeconds(input.durationSec);
  const trim = sanitizeTrimRange(input.trimStartSec, input.trimEndSec, durationSec);
  const now = new Date().toISOString();
  const record: MediaAttachmentRecord = {
    id: createId(),
    scope,
    kind: validated.kind,
    title: sanitizeMediaTitle(input.title ?? '', fileName),
    note: sanitizeMediaNote(input.note ?? ''),
    mimeType: validated.mimeType,
    sizeBytes: validated.blob.size,
    fileName,
    ...trim,
    ...(durationSec === undefined ? {} : {durationSec}),
    ...(optionalDimension(input.width) === undefined ? {} : {width: optionalDimension(input.width)}),
    ...(optionalDimension(input.height) === undefined ? {} : {height: optionalDimension(input.height)}),
    createdAtIso: now,
    updatedAtIso: now,
    blob: validated.blob,
  };

  return withStore('readwrite', (store, complete, fail) => {
    const request = store.getAll();
    request.onsuccess = () => {
      const records = (request.result as unknown[])
        .map(normalizeRecord)
        .filter((item): item is MediaAttachmentRecord => item !== null);
      if (records.filter((item) => item.scope === scope).length >= MAX_ATTACHMENTS_PER_SCOPE) {
        fail(new MediaVaultError('scope_limit_reached'));
        return;
      }
      store.put(record);
      complete(record);
    };
  });
}

export async function updateMediaAttachment(
  id: string,
  patch: UpdateMediaAttachmentPatch,
): Promise<MediaAttachmentRecord> {
  return withStore('readwrite', (store, complete, fail) => {
    const request = store.get(id);
    request.onsuccess = () => {
      try {
        const current = normalizeRecord(request.result);
        if (!current) {
          fail(new MediaVaultError('not_found'));
          return;
        }

        const fileName = cleanFileName(patch.fileName ?? current.fileName);
        const blob = patch.blob ?? current.blob;
        const validated = validatedBlob(blob, fileName);
        if (validated.kind !== current.kind) {
          fail(new MediaVaultError('unsupported_type'));
          return;
        }

        const durationInput = patch.durationSec === undefined ? current.durationSec : patch.durationSec;
        const durationSec = optionalSeconds(durationInput);
        const trim = sanitizeTrimRange(
          clampRangeField(patch, 'trimStartSec', current.trimStartSec),
          clampRangeField(patch, 'trimEndSec', current.trimEndSec),
          durationSec,
        );
        const next: MediaAttachmentRecord = {
          ...current,
          ...(patch.title === undefined ? {} : {title: sanitizeMediaTitle(patch.title, fileName)}),
          ...(patch.note === undefined ? {} : {note: sanitizeMediaNote(patch.note)}),
          fileName,
          mimeType: validated.mimeType,
          sizeBytes: validated.blob.size,
          ...(durationSec === undefined ? {durationSec: undefined} : {durationSec}),
          ...(Object.prototype.hasOwnProperty.call(patch, 'width')
            ? optionalDimension(patch.width) === undefined ? {width: undefined} : {width: optionalDimension(patch.width)}
            : {}),
          ...(Object.prototype.hasOwnProperty.call(patch, 'height')
            ? optionalDimension(patch.height) === undefined ? {height: undefined} : {height: optionalDimension(patch.height)}
            : {}),
          ...trim,
          updatedAtIso: new Date().toISOString(),
          blob: validated.blob,
        };
        store.put(next);
        complete(next);
      } catch (error) {
        fail(error instanceof MediaVaultError ? error : new MediaVaultError('storage_error'));
      }
    };
  });
}

export async function deleteMediaAttachment(id: string): Promise<void> {
  return withStore('readwrite', (store, complete) => {
    store.delete(id);
    complete(undefined);
  });
}

export async function clearAllMediaAttachments(): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  return withStore('readwrite', (store, complete) => {
    store.clear();
    complete(undefined);
  });
}
