import React, {lazy, Suspense, useCallback, useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {ChevronDown, FilePlus2, Image as ImageIcon, Music2, Trash2, Video, X} from 'lucide-react';
import {useDialog} from '../hooks/useDialog';
import {formatLocalizedDate} from '../services/dateService';
import {
  deleteMediaAttachment,
  formatMediaSeconds,
  formatMediaSize,
  listMediaAttachments,
  MediaVaultError,
  sanitizeMediaNote,
  sanitizeMediaTitle,
  sanitizeTrimRange,
  saveMediaAttachment,
  updateMediaAttachment,
  validateMediaFile,
  type MediaAttachmentRecord,
  type MediaKind,
  type MediaScope,
} from '../services/mediaVaultService';
import type {LanguageCode, RegionCode} from '../types/finance';
import type {ImageCropResult} from './ImageCropEditorModal';

const ImageCropEditorModal = lazy(() =>
  import('./ImageCropEditorModal').then((module) => ({default: module.ImageCropEditorModal})),
);

interface MediaAttachmentsPanelProps {
  scope: MediaScope;
  lang: LanguageCode;
  region: RegionCode;
  defaultExpanded?: boolean;
  title?: string;
  onReferenceInTutor?: (prompt: string) => void;
}

interface MediaDraft {
  id?: string;
  kind: MediaKind;
  blob: Blob;
  mimeType: string;
  fileName: string;
  title: string;
  note: string;
  trimStartInput: string;
  trimEndInput: string;
  durationSec?: number;
  width?: number;
  height?: number;
}

const ACCEPTED_MEDIA_TYPES = [
  'image/png', 'image/jpeg', 'image/webp',
  'audio/mpeg', 'audio/mp4', 'audio/wav', 'audio/webm', 'audio/ogg',
  'video/mp4', 'video/webm', 'video/quicktime',
].join(',');

function optionalDecimal(raw: string): number | null | 'invalid' {
  if (!raw.trim()) return null;
  const normalized = raw.trim().replace(',', '.');
  const value = Number(normalized);
  return Number.isFinite(value) && value >= 0 ? value : 'invalid';
}

function toDraft(record: MediaAttachmentRecord): MediaDraft {
  return {
    id: record.id,
    kind: record.kind,
    blob: record.blob,
    mimeType: record.mimeType,
    fileName: record.fileName,
    title: record.title,
    note: record.note,
    trimStartInput: record.trimStartSec === undefined ? '' : String(record.trimStartSec),
    trimEndInput: record.trimEndSec === undefined ? '' : String(record.trimEndSec),
    durationSec: record.durationSec,
    width: record.width,
    height: record.height,
  };
}

export const MediaAttachmentsPanel: React.FC<MediaAttachmentsPanelProps> = ({
  scope,
  lang,
  region,
  defaultExpanded = false,
  title,
  onReferenceInTutor,
}) => {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [attachments, setAttachments] = useState<MediaAttachmentRecord[]>([]);
  const [attachmentUrls, setAttachmentUrls] = useState<Record<string, string>>({});
  const [draft, setDraft] = useState<MediaDraft | null>(null);
  const [draftUrl, setDraftUrl] = useState<string | null>(null);
  const [cropSource, setCropSource] = useState<File | Blob | string | null>(null);
  const [imageEditorOpen, setImageEditorOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [referencedId, setReferencedId] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mediaDialogRef = useRef<HTMLDivElement | null>(null);
  const mediaElementRef = useRef<HTMLAudioElement | HTMLVideoElement | null>(null);
  const mediaDialogOpen = Boolean(draft && draft.kind !== 'image' && !imageEditorOpen);

  const errorCopy = useCallback((errorCode: string): string => {
    if (errorCode === 'empty_file') {
      return lang === 'es' ? 'El archivo está vacío.' : 'This file is empty.';
    }
    if (errorCode === 'unsupported_type') {
      return lang === 'es'
        ? 'Ese tipo de archivo no está permitido. Elige una imagen, un audio o un video compatible.'
        : 'That file type is not supported. Choose a compatible image, audio, or video.';
    }
    if (errorCode === 'file_too_large') {
      return lang === 'es' ? 'El archivo supera el tamaño permitido.' : 'This file is above the size limit.';
    }
    if (errorCode === 'scope_limit_reached') {
      return lang === 'es'
        ? 'Llegaste al máximo de 20 archivos en esta sección.'
        : 'This section has reached its limit of 20 files.';
    }
    if (errorCode === 'unavailable') {
      return lang === 'es'
        ? 'No se pudo abrir el espacio de archivos en este equipo.'
        : 'File storage could not be opened on this device.';
    }
    if (errorCode === 'not_found') {
      return lang === 'es' ? 'No encontramos ese archivo guardado.' : 'That saved file could not be found.';
    }
    return lang === 'es' ? 'No pudimos completar el cambio. Intenta otra vez.' : 'We could not complete that change. Try again.';
  }, [lang]);

  const refreshAttachments = useCallback(async () => {
    setLoading(true);
    try {
      setAttachments(await listMediaAttachments(scope));
      setError('');
    } catch (loadError) {
      setError(errorCopy(loadError instanceof MediaVaultError ? loadError.code : 'storage_error'));
    } finally {
      setLoading(false);
    }
  }, [errorCopy, scope]);

  useEffect(() => {
    void refreshAttachments();
  }, [refreshAttachments]);

  useEffect(() => {
    if (!expanded) {
      setAttachmentUrls({});
      return undefined;
    }
    const urls: Record<string, string> = {};
    for (const attachment of attachments) {
      urls[attachment.id] = URL.createObjectURL(attachment.blob);
    }
    setAttachmentUrls(urls);
    return () => Object.values(urls).forEach((url) => URL.revokeObjectURL(url));
  }, [attachments, expanded]);

  useEffect(() => {
    if (!draft || imageEditorOpen) {
      setDraftUrl(null);
      return undefined;
    }
    const url = URL.createObjectURL(draft.blob);
    setDraftUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [draft?.blob, imageEditorOpen]);

  const closeDraft = useCallback(() => {
    setDraft(null);
    setCropSource(null);
    setImageEditorOpen(false);
    setError('');
  }, []);

  useDialog({dialogRef: mediaDialogRef, isOpen: mediaDialogOpen, onClose: closeDraft});

  const startDraft = (file: File) => {
    const validation = validateMediaFile(file);
    if (!validation.ok) {
      setError(errorCopy(validation.code));
      return;
    }
    const fileName = file.name || (lang === 'es' ? 'archivo adjunto' : 'attachment');
    const normalizedBlob = file.type.trim().toLowerCase() === validation.mimeType
      ? file
      : file.slice(0, file.size, validation.mimeType);
    const nextDraft: MediaDraft = {
      kind: validation.kind,
      blob: normalizedBlob,
      mimeType: validation.mimeType,
      fileName,
      title: sanitizeMediaTitle('', fileName),
      note: '',
      trimStartInput: '',
      trimEndInput: '',
    };
    setError('');
    setDraft(nextDraft);
    if (validation.kind === 'image') {
      setCropSource(normalizedBlob);
      setImageEditorOpen(true);
    }
  };

  const editAttachment = (attachment: MediaAttachmentRecord) => {
    setError('');
    setDraft(toDraft(attachment));
    if (attachment.kind === 'image') {
      setCropSource(attachment.blob);
      setImageEditorOpen(true);
    }
  };

  const applyCrop = (result: ImageCropResult) => {
    setDraft((current) => current ? {
      ...current,
      blob: result.blob,
      mimeType: result.mimeType,
      width: result.width,
      height: result.height,
    } : null);
    setImageEditorOpen(false);
    setCropSource(null);
  };

  const saveDraft = async () => {
    if (!draft || saving) return;
    const start = optionalDecimal(draft.trimStartInput);
    const end = optionalDecimal(draft.trimEndInput);
    if (start === 'invalid' || end === 'invalid') {
      setError(lang === 'es' ? 'Escribe segundos válidos, como 12.5.' : 'Enter valid seconds, such as 12.5.');
      return;
    }
    const trim = sanitizeTrimRange(start, end, draft.durationSec);
    if (typeof start === 'number' && typeof end === 'number' && end <= start) {
      setError(lang === 'es' ? 'El fin debe quedar después del inicio.' : 'The end must be after the start.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const metadata = {
        blob: draft.blob,
        fileName: draft.fileName,
        title: sanitizeMediaTitle(draft.title, draft.fileName),
        note: sanitizeMediaNote(draft.note),
        trimStartSec: trim.trimStartSec ?? null,
        trimEndSec: trim.trimEndSec ?? null,
        ...(draft.durationSec === undefined ? {} : {durationSec: draft.durationSec}),
        ...(draft.width === undefined ? {} : {width: draft.width}),
        ...(draft.height === undefined ? {} : {height: draft.height}),
      };
      if (draft.id) await updateMediaAttachment(draft.id, metadata);
      else await saveMediaAttachment({scope, ...metadata});
      closeDraft();
      await refreshAttachments();
    } catch (saveError) {
      setError(errorCopy(saveError instanceof MediaVaultError ? saveError.code : 'storage_error'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteMediaAttachment(id);
      setConfirmDeleteId(null);
      await refreshAttachments();
    } catch (deleteError) {
      setError(errorCopy(deleteError instanceof MediaVaultError ? deleteError.code : 'storage_error'));
    }
  };

  const handlePlayClip = () => {
    const player = mediaElementRef.current;
    if (!player || !draft) return;
    const start = optionalDecimal(draft.trimStartInput);
    player.currentTime = typeof start === 'number' ? start : 0;
    void player.play().catch(() => {
      setError(lang === 'es' ? 'No pudimos reproducir este archivo.' : 'We could not play this file.');
    });
  };

  const stopAtTrimEnd = () => {
    const player = mediaElementRef.current;
    if (!player || !draft) return;
    const end = optionalDecimal(draft.trimEndInput);
    if (typeof end === 'number' && end > 0 && player.currentTime >= end) player.pause();
  };

  const referenceInTutor = (kind: MediaKind, id: string) => {
    if (!onReferenceInTutor) return;
    onReferenceInTutor(lang === 'es'
      ? `Quiero conversar sobre cómo revisar un adjunto de tipo ${kind === 'image' ? 'imagen' : kind === 'audio' ? 'audio' : 'video'} sin compartir información personal.`
      : `I would like to discuss how to review a ${kind} attachment without sharing personal information.`);
    setReferencedId(id);
    window.setTimeout(() => setReferencedId(''), 2200);
  };

  const visibleTitle = title ?? (lang === 'es' ? 'Archivos y notas' : 'Files and notes');
  const displaySize = (attachment: MediaAttachmentRecord) => formatMediaSize(attachment.sizeBytes, lang);

  return (
    <section className="min-w-0 overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls="media-attachments-content"
        onClick={() => setExpanded((value) => !value)}
        className="flex min-h-12 w-full min-w-0 items-center justify-between gap-3 px-4 py-3 text-left"
      >
        <span className="min-w-0 truncate text-sm font-semibold text-[var(--text-primary)]">{visibleTitle}</span>
        <span className="inline-flex shrink-0 items-center gap-2 text-xs text-[var(--text-secondary)]">
          <span className="rounded-full bg-[var(--bg-subtle)] px-2 py-1 tabular-nums">{attachments.length}</span>
          <ChevronDown className={`h-4 w-4 transition-transform ${expanded ? 'rotate-180' : ''}`} aria-hidden="true" />
        </span>
      </button>

      {expanded && (
        <div id="media-attachments-content" className="min-w-0 border-t border-[var(--border-hairline)] p-3 sm:p-4">
          <p className="rounded-xl bg-[var(--bg-canvas)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
            {lang === 'es'
              ? 'Tus archivos se guardan solo en este equipo. No se suben a servidores. La lectura o transcripción puede añadirse en una versión futura.'
              : 'Your files stay on this device and are not uploaded to servers. Reading or transcription may be added in a future version.'}
          </p>

          <input
            ref={fileInputRef}
            type="file"
            accept={ACCEPTED_MEDIA_TYPES}
            className="sr-only"
            aria-label={lang === 'es' ? 'Agregar archivo adjunto' : 'Add attachment file'}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) startDraft(file);
              event.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="mt-3 inline-flex min-h-[42px] max-w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-emerald)] px-4 text-sm font-semibold text-white"
          >
            <FilePlus2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            {lang === 'es' ? 'Agregar archivo' : 'Add file'}
          </button>

          {error && <p role="alert" className="mt-3 break-words text-xs text-[var(--accent-terracotta)]">{error}</p>}
          {loading && <p role="status" className="mt-3 text-xs text-[var(--text-muted)]">{lang === 'es' ? 'Cargando archivos...' : 'Loading files...'}</p>}

          {draft?.kind === 'image' && !imageEditorOpen && (
            <div className="mt-4 grid min-w-0 gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 sm:grid-cols-[96px_minmax(0,1fr)]">
              {draftUrl && <img src={draftUrl} alt="" className="h-24 w-24 rounded-lg object-cover" />}
              <div className="min-w-0 space-y-3">
                <label className="block text-xs font-medium text-[var(--text-secondary)]">
                  {lang === 'es' ? 'Título' : 'Title'}
                  <input
                    type="text"
                    maxLength={80}
                    value={draft.title}
                    onChange={(event) => setDraft((current) => current ? {...current, title: event.target.value} : null)}
                    className="mt-1 block min-h-[40px] w-full min-w-0 rounded-lg border border-[var(--border-control)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                  />
                </label>
                <label className="block text-xs font-medium text-[var(--text-secondary)]">
                  {lang === 'es' ? 'Nota (opcional)' : 'Note (optional)'}
                  <textarea
                    rows={2}
                    maxLength={400}
                    value={draft.note}
                    onChange={(event) => setDraft((current) => current ? {...current, note: event.target.value} : null)}
                    className="mt-1 block w-full min-w-0 resize-y rounded-lg border border-[var(--border-control)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)]"
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => { setCropSource(draft.blob); setImageEditorOpen(true); }} className="min-h-[40px] rounded-lg border border-[var(--border-control)] px-3 text-xs font-semibold">
                    {lang === 'es' ? 'Editar recorte' : 'Edit crop'}
                  </button>
                  <button type="button" disabled={saving} onClick={() => void saveDraft()} className="min-h-[40px] rounded-lg bg-[var(--accent-emerald)] px-3 text-xs font-semibold text-white disabled:opacity-50">
                    {saving ? lang === 'es' ? 'Guardando...' : 'Saving...' : lang === 'es' ? 'Guardar en este equipo' : 'Save on this device'}
                  </button>
                  <button type="button" disabled={saving} onClick={closeDraft} className="min-h-[40px] rounded-lg px-3 text-xs font-semibold text-[var(--text-secondary)] disabled:opacity-50">
                    {lang === 'es' ? 'Cancelar' : 'Cancel'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {!loading && attachments.length === 0 && !draft && (
            <p className="mt-4 rounded-xl border border-dashed border-[var(--border-control)] p-4 text-center text-xs text-[var(--text-muted)]">
              {lang === 'es' ? 'Todavía no hay archivos guardados aquí.' : 'There are no files saved here yet.'}
            </p>
          )}

          {attachments.length > 0 && (
            <ul className="mt-4 grid min-w-0 gap-3">
              {attachments.map((attachment) => {
                const mediaUrl = attachmentUrls[attachment.id];
                const Icon = attachment.kind === 'image' ? ImageIcon : attachment.kind === 'audio' ? Music2 : Video;
                const trimLabel = attachment.trimStartSec !== undefined || attachment.trimEndSec !== undefined
                  ? `${lang === 'es' ? 'Fragmento' : 'Clip'}: ${formatMediaSeconds(attachment.trimStartSec ?? 0)}${attachment.trimEndSec === undefined ? '' : ` ${lang === 'es' ? 'a' : 'to'} ${formatMediaSeconds(attachment.trimEndSec)}`}`
                  : '';
                return (
                  <li key={attachment.id} className="grid min-w-0 gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 sm:grid-cols-[112px_minmax(0,1fr)]">
                    <div className="flex min-h-20 min-w-0 items-center justify-center overflow-hidden rounded-lg bg-[var(--bg-subtle)]">
                      {mediaUrl && attachment.kind === 'image' && <img src={mediaUrl} alt={attachment.title} className="h-full max-h-36 w-full object-cover" />}
                      {mediaUrl && attachment.kind === 'audio' && <audio controls preload="metadata" src={mediaUrl} className="w-full" />}
                      {mediaUrl && attachment.kind === 'video' && <video controls playsInline preload="metadata" src={mediaUrl} className="max-h-36 w-full" />}
                      {!mediaUrl && <Icon className="h-5 w-5 text-[var(--text-muted)]" aria-hidden="true" />}
                    </div>
                    <div className="min-w-0">
                      <div className="flex min-w-0 items-start justify-between gap-2">
                        <h3 className="min-w-0 break-words text-sm font-semibold text-[var(--text-primary)]">{attachment.title}</h3>
                        <span className="shrink-0 whitespace-nowrap text-[10px] text-[var(--text-muted)]">{displaySize(attachment)}</span>
                      </div>
                      <p className="mt-1 text-[11px] text-[var(--text-muted)]">{formatLocalizedDate(attachment.createdAtIso, region, lang)}</p>
                      {attachment.note && <p className="mt-2 whitespace-pre-wrap break-words text-xs text-[var(--text-secondary)]">{attachment.note}</p>}
                      {trimLabel && <p className="mt-2 text-[11px] text-[var(--text-secondary)]">{trimLabel}</p>}
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button type="button" onClick={() => editAttachment(attachment)} className="min-h-[36px] rounded-lg border border-[var(--border-control)] px-3 text-[11px] font-semibold">
                          {lang === 'es' ? 'Editar' : 'Edit'}
                        </button>
                        {onReferenceInTutor && (
                          <button type="button" onClick={() => referenceInTutor(attachment.kind, attachment.id)} className="min-h-[36px] rounded-lg px-3 text-[11px] font-semibold text-[var(--accent-emerald)] hover:bg-[var(--bg-surface)]">
                            {referencedId === attachment.id
                              ? lang === 'es' ? 'Listo para preguntar' : 'Ready to ask'
                              : lang === 'es' ? 'Usar en Tutor' : 'Use in Tutor'}
                          </button>
                        )}
                        {confirmDeleteId === attachment.id ? (
                          <span className="inline-flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] text-[var(--text-secondary)]">{lang === 'es' ? '¿Eliminar?' : 'Delete?'}</span>
                            <button type="button" onClick={() => void handleDelete(attachment.id)} className="min-h-[36px] rounded-lg px-2 text-[11px] font-bold text-[var(--accent-terracotta)]">{lang === 'es' ? 'Confirmar' : 'Confirm'}</button>
                            <button type="button" onClick={() => setConfirmDeleteId(null)} className="min-h-[36px] rounded-lg px-2 text-[11px] font-semibold">{lang === 'es' ? 'Cancelar' : 'Cancel'}</button>
                          </span>
                        ) : (
                          <button type="button" onClick={() => setConfirmDeleteId(attachment.id)} aria-label={lang === 'es' ? `Eliminar ${attachment.title}` : `Delete ${attachment.title}`} className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--accent-terracotta)]">
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            {lang === 'es' ? 'Eliminar' : 'Delete'}
                          </button>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {mediaDialogOpen && draft && typeof document !== 'undefined' && createPortal((
        <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/60 px-3 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] sm:items-center sm:px-4">
          <div ref={mediaDialogRef} role="dialog" aria-modal="true" aria-labelledby="media-editor-title" className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xl sm:rounded-3xl">
            <header className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--border-hairline)] px-4 py-3 sm:px-5">
              <h2 id="media-editor-title" className="min-w-0 text-base font-bold">
                {draft.id ? lang === 'es' ? 'Editar archivo' : 'Edit file' : lang === 'es' ? 'Preparar archivo' : 'Prepare file'}
              </h2>
              <button type="button" onClick={closeDraft} aria-label={lang === 'es' ? 'Cerrar editor' : 'Close editor'} className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-canvas)]">
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </header>
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
              {draft.kind === 'audio' ? (
                <audio
                  ref={(element) => { mediaElementRef.current = element; }}
                  controls
                  preload="metadata"
                  src={draftUrl ?? undefined}
                  onLoadedMetadata={(event) => {
                    const duration = event.currentTarget.duration;
                    if (Number.isFinite(duration)) setDraft((current) => current ? {...current, durationSec: duration} : null);
                  }}
                  onTimeUpdate={stopAtTrimEnd}
                  className="w-full"
                />
              ) : (
                <video
                  ref={(element) => { mediaElementRef.current = element; }}
                  controls
                  playsInline
                  preload="metadata"
                  src={draftUrl ?? undefined}
                  onLoadedMetadata={(event) => {
                    const duration = event.currentTarget.duration;
                    if (Number.isFinite(duration)) setDraft((current) => current ? {...current, durationSec: duration} : null);
                  }}
                  onTimeUpdate={stopAtTrimEnd}
                  className="max-h-[40dvh] w-full rounded-xl bg-black"
                />
              )}

              <label className="block text-xs font-medium text-[var(--text-secondary)]">
                {lang === 'es' ? 'Título' : 'Title'}
                <input type="text" maxLength={80} value={draft.title} onChange={(event) => setDraft((current) => current ? {...current, title: event.target.value} : null)} className="mt-1 block min-h-[42px] w-full min-w-0 rounded-lg border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)]" />
              </label>
              <label className="block text-xs font-medium text-[var(--text-secondary)]">
                {lang === 'es' ? 'Nota breve (opcional)' : 'Short note (optional)'}
                <textarea rows={2} maxLength={400} value={draft.note} onChange={(event) => setDraft((current) => current ? {...current, note: event.target.value} : null)} className="mt-1 block w-full min-w-0 resize-y rounded-lg border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]" />
              </label>
              <div className="grid min-w-0 grid-cols-2 gap-3">
                <label className="block min-w-0 text-xs font-medium text-[var(--text-secondary)]">
                  {lang === 'es' ? 'Inicio (seg)' : 'Start (sec)'}
                  <input type="number" min="0" step="0.1" inputMode="decimal" value={draft.trimStartInput} onChange={(event) => setDraft((current) => current ? {...current, trimStartInput: event.target.value} : null)} className="mt-1 block min-h-[42px] w-full min-w-0 rounded-lg border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)]" />
                </label>
                <label className="block min-w-0 text-xs font-medium text-[var(--text-secondary)]">
                  {lang === 'es' ? 'Fin (seg)' : 'End (sec)'}
                  <input type="number" min="0" step="0.1" inputMode="decimal" value={draft.trimEndInput} onChange={(event) => setDraft((current) => current ? {...current, trimEndInput: event.target.value} : null)} className="mt-1 block min-h-[42px] w-full min-w-0 rounded-lg border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)]" />
                </label>
              </div>
              <button type="button" onClick={handlePlayClip} className="min-h-[40px] rounded-lg border border-[var(--border-control)] px-3 text-xs font-semibold">
                {lang === 'es' ? 'Reproducir fragmento' : 'Play clip'}
              </button>
              {error && <p role="alert" className="text-xs text-[var(--accent-terracotta)]">{error}</p>}
            </div>
            <footer className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-[var(--border-hairline)] px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-5 sm:py-4">
              <button type="button" disabled={saving} onClick={closeDraft} className="min-h-[42px] rounded-xl border border-[var(--border-control)] px-4 text-sm font-semibold disabled:opacity-50">{lang === 'es' ? 'Cancelar' : 'Cancel'}</button>
              <button type="button" disabled={saving} onClick={() => void saveDraft()} className="min-h-[42px] rounded-xl bg-[var(--accent-emerald)] px-4 text-sm font-semibold text-white disabled:opacity-50">
                {saving ? lang === 'es' ? 'Guardando...' : 'Saving...' : draft.id ? lang === 'es' ? 'Guardar cambios' : 'Save changes' : lang === 'es' ? 'Guardar en este equipo' : 'Save on this device'}
              </button>
            </footer>
          </div>
        </div>
      ), document.body)}

      {imageEditorOpen && (
        <Suspense fallback={null}>
          <ImageCropEditorModal
            isOpen={imageEditorOpen}
            source={cropSource}
            lang={lang}
            shape="rect"
            allowAspectChange
            initialAspect="original"
            outputMaxSize={1400}
            maxOutputBytes={2 * 1024 * 1024}
            title={lang === 'es' ? 'Ajustar imagen' : 'Adjust image'}
            onCancel={closeDraft}
            onSave={applyCrop}
          />
        </Suspense>
      )}
    </section>
  );
};
