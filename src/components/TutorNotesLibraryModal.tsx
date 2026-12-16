import React, {useEffect, useMemo, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {CurrencyCode, LanguageCode, RegionCode} from '../types/finance';
import type {TutorSavedNote} from '../services/tutorSessionService';
import {
  exportTutorNotesMarkdown,
  filterTutorNotes,
  sortTutorNotes,
  type TutorNotesFilter,
} from '../services/tutorNotesVaultService';
import {formatLocalizedDate} from '../services/dateService';
import {useDialog} from '../hooks/useDialog';

export type TutorNotesLibraryInitialMode = 'list' | 'create' | {editId: string};
export type TutorNotesErrorCode = 'limit_reached' | 'storage_failed';

interface TutorNotesLibraryModalProps {
  isOpen: boolean;
  onClose: () => void;
  notes: TutorSavedNote[];
  lang: LanguageCode;
  region: RegionCode;
  currency: CurrencyCode;
  initialMode?: TutorNotesLibraryInitialMode;
  notesError?: TutorNotesErrorCode | null;
  onClearNotesError?: () => void;
  onSaveNote: (note: TutorSavedNote) => void;
  onDeleteNote: (id: string) => void;
  onCreateSavingsGoal: (title: string, targetAmount: number) => void;
}

const PAGE_SIZE = 20;
const SEARCH_THRESHOLD = 160;

const FILTER_OPTIONS: Array<{id: TutorNotesFilter; es: string; en: string}> = [
  {id: 'all', es: 'Todas', en: 'All'},
  {id: 'pinned', es: 'Fijadas', en: 'Pinned'},
  {id: 'note', es: 'Notas', en: 'Notes'},
  {id: 'plan', es: 'Planes', en: 'Plans'},
];

const ACTION_BUTTON_CLASS = 'inline-flex min-h-[34px] min-w-0 items-center gap-1 rounded-md px-2 text-[11px] font-semibold text-[var(--accent-emerald)] hover:bg-[var(--accent-emerald-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]';
const DANGER_BUTTON_CLASS = 'inline-flex min-h-[34px] min-w-0 items-center gap-1 rounded-md px-2 text-[11px] font-semibold text-[var(--text-muted)] hover:bg-[var(--accent-terracotta-soft)] hover:text-[var(--accent-terracotta)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-terracotta)]';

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

function createNoteId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    // Fall back to a local identifier when randomUUID is unavailable.
  }
  return `tutor${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

function isLongBody(body: string): boolean {
  return body.length > SEARCH_THRESHOLD || body.split('\n').length > 3;
}

export const TutorNotesLibraryModal: React.FC<TutorNotesLibraryModalProps> = ({
  isOpen,
  onClose,
  notes,
  lang,
  region,
  currency,
  initialMode = 'list',
  notesError = null,
  onClearNotesError,
  onSaveNote,
  onDeleteNote,
  onCreateSavingsGoal,
}) => {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialog({dialogRef, isOpen, onClose});
  const notesRef = useRef(notes);
  notesRef.current = notes;

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<TutorNotesFilter>('all');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [editorMode, setEditorMode] = useState<'create' | 'edit' | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftKind, setDraftKind] = useState<'note' | 'plan'>('note');
  const [draftTitle, setDraftTitle] = useState('');
  const [draftBody, setDraftBody] = useState('');
  const [formError, setFormError] = useState('');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedNoteId, setCopiedNoteId] = useState<string | null>(null);
  const [goalNoteId, setGoalNoteId] = useState<string | null>(null);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const copyTimerRef = useRef<number | null>(null);

  const initialModeKey = typeof initialMode === 'object'
    ? `edit:${initialMode.editId}`
    : initialMode;

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [query, filter]);

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    setFilter('all');
    setVisibleCount(PAGE_SIZE);
    setExpandedIds(new Set());
    setConfirmDeleteId(null);
    setCopiedNoteId(null);
    setGoalNoteId(null);
    setGoalTitle('');
    setGoalTarget('');
    setFormError('');
    if (initialModeKey === 'create') {
      setEditorMode('create');
      setEditingId(null);
      setDraftKind('note');
      setDraftTitle('');
      setDraftBody('');
      return;
    }
    if (initialModeKey.startsWith('edit:')) {
      const editId = initialModeKey.slice(5);
      const target = notesRef.current.find((note) => note.id === editId);
      if (target) {
        setEditorMode('edit');
        setEditingId(target.id);
        setDraftKind(target.kind);
        setDraftTitle(target.title);
        setDraftBody(target.body);
      } else {
        setEditorMode(null);
        setEditingId(null);
        setDraftKind('note');
        setDraftTitle('');
        setDraftBody('');
      }
      return;
    }
    setEditorMode(null);
    setEditingId(null);
    setDraftKind('note');
    setDraftTitle('');
    setDraftBody('');
  }, [isOpen, initialModeKey]);

  const filteredNotes = useMemo(
    () => filterTutorNotes(notes, query, filter),
    [notes, query, filter],
  );
  const visibleNotes = useMemo(
    () => filteredNotes.slice(0, visibleCount),
    [filteredNotes, visibleCount],
  );
  const hasActiveFilters = query.trim().length > 0 || filter !== 'all';
  const exportNotes = hasActiveFilters ? filteredNotes : sortTutorNotes(notes);

  const resetEditor = () => {
    setEditorMode(null);
    setEditingId(null);
    setDraftKind('note');
    setDraftTitle('');
    setDraftBody('');
    setFormError('');
  };

  const openCreateEditor = () => {
    setEditorMode('create');
    setEditingId(null);
    setDraftKind('note');
    setDraftTitle('');
    setDraftBody('');
    setFormError('');
  };

  const openEditEditor = (note: TutorSavedNote) => {
    setEditorMode('edit');
    setEditingId(note.id);
    setDraftKind(note.kind);
    setDraftTitle(note.title);
    setDraftBody(note.body);
    setFormError('');
    setConfirmDeleteId(null);
    setGoalNoteId(null);
  };

  const handleEditorSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const title = draftTitle.trim();
    const body = draftBody.trim();
    if (!title && !body) {
      setFormError(lang === 'es' ? 'Escribe un título y un contenido.' : 'Enter a title and content.');
      return;
    }
    if (!title) {
      setFormError(lang === 'es' ? 'Escribe un título.' : 'Enter a title.');
      return;
    }
    if (!body) {
      setFormError(lang === 'es' ? 'Escribe un contenido.' : 'Enter content.');
      return;
    }

    const nowIso = new Date().toISOString();
    if (editorMode === 'edit') {
      const existing = editingId
        ? notesRef.current.find((note) => note.id === editingId)
        : null;
      if (!existing) {
        resetEditor();
        return;
      }
      onSaveNote({
        ...existing,
        title: title.slice(0, 120),
        body: body.slice(0, 6_000),
        kind: draftKind,
        updatedAtIso: nowIso,
      });
    } else {
      onSaveNote({
        id: createNoteId(),
        title: title.slice(0, 120),
        body: body.slice(0, 6_000),
        kind: draftKind,
        createdAtIso: nowIso,
      });
    }
    resetEditor();
  };

  const handleCopy = async (note: TutorSavedNote) => {
    try {
      await navigator.clipboard.writeText(`${note.title}\n${note.body}`);
    } catch {
      return;
    }
    setCopiedNoteId(note.id);
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedNoteId((current) => (current === note.id ? null : current));
      copyTimerRef.current = null;
    }, 1600);
  };

  const handleTogglePin = (note: TutorSavedNote) => {
    onSaveNote({...note, pinned: note.pinned !== true});
  };

  const toggleExpanded = (id: string) => {
    setExpandedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const openGoalForm = (note: TutorSavedNote) => {
    setGoalNoteId(note.id);
    setGoalTitle(note.title);
    setGoalTarget('');
    setConfirmDeleteId(null);
  };

  const handleCreateGoal = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const target = Number(goalTarget);
    if (!goalTitle.trim() || !Number.isFinite(target) || target <= 0) return;
    onCreateSavingsGoal(goalTitle.trim(), target);
    setGoalNoteId(null);
    setGoalTitle('');
    setGoalTarget('');
  };

  const handleConfirmDelete = (id: string) => {
    onDeleteNote(id);
    setConfirmDeleteId(null);
    if (editingId === id) {
      resetEditor();
    }
    if (goalNoteId === id) {
      setGoalNoteId(null);
      setGoalTitle('');
      setGoalTarget('');
    }
    setExpandedIds((current) => {
      if (!current.has(id)) return current;
      const next = new Set(current);
      next.delete(id);
      return next;
    });
  };

  const handleExport = () => {
    if (exportNotes.length === 0 || typeof document === 'undefined') return;
    const markdown = exportTutorNotesMarkdown(exportNotes, lang);
    const blob = new Blob([markdown], {type: 'text/markdown;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'finmentor-notes.md';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal((
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 px-3 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-sm sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tutor-notes-library-title"
        className="flex max-h-[86dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xl sm:max-h-[84dvh] sm:rounded-3xl"
      >
        <header className="shrink-0 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="flex min-w-0 items-start justify-between gap-3">
            <div className="min-w-0">
              <h2
                id="tutor-notes-library-title"
                className="break-words font-display text-base font-bold sm:text-lg"
              >
                {editorMode === 'edit'
                  ? lang === 'es' ? 'Editar nota o plan' : 'Edit note or plan'
                  : editorMode === 'create'
                    ? lang === 'es' ? 'Nueva nota o plan' : 'New note or plan'
                    : lang === 'es' ? 'Biblioteca de notas y planes' : 'Notes and plans library'}
              </h2>
              {editorMode ? (
                <button
                  type="button"
                  onClick={resetEditor}
                  className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-emerald)] underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  {lang === 'es' ? 'Volver a la lista' : 'Back to list'}
                </button>
              ) : (
                <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                  {lang === 'es' ? `${notes.length} en total` : `${notes.length} total`}
                </p>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {!editorMode && (
                <button
                  type="button"
                  onClick={openCreateEditor}
                  className="fm-btn-secondary hidden min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-[11px] font-semibold sm:inline-flex"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  {lang === 'es' ? 'Nueva nota' : 'New note'}
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label={lang === 'es' ? 'Cerrar biblioteca de notas' : 'Close notes library'}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-canvas)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
          {!editorMode && (
            <button
              type="button"
              onClick={openCreateEditor}
              className="fm-btn-secondary mt-3 inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold sm:hidden"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              {lang === 'es' ? 'Nueva nota' : 'New note'}
            </button>
          )}
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain fm-dialog-scroll-area px-4 py-4 sm:px-5">
          {notesError && (
            <div
              role="alert"
              className="mb-3 flex items-start justify-between gap-2 rounded-xl border border-[var(--accent-terracotta)]/30 bg-[var(--accent-terracotta-soft)] p-3 text-[11px] leading-relaxed text-[var(--accent-terracotta)]"
            >
              <p className="min-w-0 break-words">{getTutorNotesErrorCopy(notesError, lang)}</p>
              {onClearNotesError && (
                <button
                  type="button"
                  onClick={onClearNotesError}
                  aria-label={lang === 'es' ? 'Descartar aviso' : 'Dismiss notice'}
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-terracotta)]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          {editorMode ? (
            <form
              onSubmit={handleEditorSubmit}
              noValidate
              className="min-w-0"
            >
              <div
                className="flex flex-wrap gap-1.5"
                role="group"
                aria-label={lang === 'es' ? 'Tipo de registro' : 'Entry type'}
              >
                {(['note', 'plan'] as const).map((kindOption) => (
                  <button
                    key={kindOption}
                    type="button"
                    aria-pressed={draftKind === kindOption}
                    onClick={() => setDraftKind(kindOption)}
                    className={`min-h-[34px] rounded-lg px-3 text-[11px] font-semibold ${
                      draftKind === kindOption
                        ? 'border border-[var(--accent-emerald)] bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]'
                        : 'border border-[var(--border-hairline)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {kindOption === 'plan' ? 'Plan' : lang === 'es' ? 'Nota' : 'Note'}
                  </button>
                ))}
              </div>
              <label className="mt-3 block min-w-0 text-[11px] font-semibold text-[var(--text-secondary)]">
                {lang === 'es' ? 'Título' : 'Title'}
                <input
                  type="text"
                  required
                  aria-required="true"
                  maxLength={120}
                  value={draftTitle}
                  onChange={(event) => setDraftTitle(event.target.value)}
                  className="mt-1 min-h-[40px] w-full min-w-0 rounded-lg border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)]"
                />
              </label>
              <label className="mt-3 block min-w-0 text-[11px] font-semibold text-[var(--text-secondary)]">
                {lang === 'es' ? 'Contenido' : 'Content'}
                <textarea
                  rows={5}
                  required
                  aria-required="true"
                  maxLength={6_000}
                  value={draftBody}
                  onChange={(event) => setDraftBody(event.target.value)}
                  className="mt-1 w-full min-w-0 resize-y rounded-lg border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
                />
              </label>
              {formError && (
                <p role="alert" className="mt-2 break-words text-[11px] text-[var(--accent-terracotta)]">
                  {formError}
                </p>
              )}
              <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={resetEditor}
                  className="fm-btn-secondary min-h-[40px] rounded-lg px-4 text-xs font-semibold"
                >
                  {lang === 'es' ? 'Cancelar' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="fm-btn-gradient min-h-[40px] rounded-lg px-4 text-xs font-semibold"
                >
                  {lang === 'es' ? 'Guardar' : 'Save'}
                </button>
              </div>
            </form>
          ) : (
            <>
          <div className="mb-3 space-y-2.5">
            <div className="relative min-w-0">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={lang === 'es' ? 'Buscar por título o contenido...' : 'Search by title or content...'}
                aria-label={lang === 'es' ? 'Buscar notas y planes' : 'Search notes and plans'}
                className="min-h-[42px] w-full min-w-0 rounded-xl border border-[var(--border-control)] bg-[var(--bg-canvas)] pl-9 pr-10 text-sm text-[var(--text-primary)]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label={lang === 'es' ? 'Limpiar búsqueda' : 'Clear search'}
                  className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
            <div
              className="flex flex-wrap gap-1.5"
              role="group"
              aria-label={lang === 'es' ? 'Filtrar notas' : 'Filter notes'}
            >
              {FILTER_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={filter === option.id}
                  onClick={() => setFilter(option.id)}
                  className={`min-h-[34px] rounded-full px-3 text-[11px] font-semibold ${
                    filter === option.id
                      ? 'border border-[var(--accent-emerald)] bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]'
                      : 'border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                  }`}
                >
                  {lang === 'es' ? option.es : option.en}
                </button>
              ))}
            </div>
          </div>

          {notes.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-5 text-center text-xs text-[var(--text-muted)]">
              {lang === 'es'
                ? 'Aún no tienes notas ni planes guardados.'
                : 'You have no saved notes or plans yet.'}
            </p>
          ) : filteredNotes.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-5 text-center">
              <p className="break-words text-xs text-[var(--text-muted)]">
                {lang === 'es'
                  ? 'No encontramos notas con esos filtros.'
                  : 'No notes match these filters.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setFilter('all');
                }}
                className="fm-btn-secondary mt-3 min-h-[36px] rounded-lg px-3 text-[11px] font-semibold"
              >
                {lang === 'es' ? 'Limpiar filtros' : 'Clear filters'}
              </button>
            </div>
          ) : (
            <>
              <ul className="space-y-2.5">
                {visibleNotes.map((note) => {
                  const isPinned = note.pinned === true;
                  const expanded = expandedIds.has(note.id);
                  const longBody = isLongBody(note.body);
                  const dateLabel = formatLocalizedDate(note.createdAtIso, region, lang);
                  const edited = Boolean(note.updatedAtIso && note.updatedAtIso !== note.createdAtIso);
                  const kindLabel = note.kind === 'plan' ? 'Plan' : lang === 'es' ? 'Nota' : 'Note';
                  const copied = copiedNoteId === note.id;
                  const confirmingDelete = confirmDeleteId === note.id;
                  const goalOpen = goalNoteId === note.id;
                  const bodyId = `tutor-note-body-${note.id}`;

                  return (
                    <li
                      key={note.id}
                      className="min-w-0 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5"
                    >
                      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--accent-emerald)]">
                          {kindLabel}
                        </span>
                        {isPinned && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-emerald-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-emerald)]">
                            <Pin className="h-3 w-3" aria-hidden="true" />
                            {lang === 'es' ? 'Fijada' : 'Pinned'}
                          </span>
                        )}
                        <span className="text-[10px] text-[var(--text-muted)]">{dateLabel}</span>
                        {edited && (
                          <span className="text-[10px] text-[var(--text-muted)]">
                            {lang === 'es' ? 'Editada' : 'Edited'}
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1.5 break-words text-sm font-semibold">{note.title}</h3>
                      <div
                        id={bodyId}
                        className={`mt-1 whitespace-pre-line break-words text-[11px] leading-relaxed text-[var(--text-secondary)] ${
                          expanded || !longBody ? '' : 'line-clamp-3'
                        }`}
                      >
                        {note.body}
                      </div>
                      {longBody && (
                        <button
                          type="button"
                          aria-expanded={expanded}
                          aria-controls={bodyId}
                          onClick={() => toggleExpanded(note.id)}
                          className="mt-1 min-h-[30px] text-[11px] font-semibold text-[var(--accent-emerald)] underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
                        >
                          {expanded
                            ? lang === 'es' ? 'Ver menos' : 'Show less'
                            : lang === 'es' ? 'Ver más' : 'Show more'}
                        </button>
                      )}
                      <div className="mt-2 flex min-w-0 flex-wrap items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleTogglePin(note)}
                          className={ACTION_BUTTON_CLASS}
                        >
                          {isPinned
                            ? <PinOff className="h-3.5 w-3.5" aria-hidden="true" />
                            : <Pin className="h-3.5 w-3.5" aria-hidden="true" />}
                          {isPinned
                            ? lang === 'es' ? 'Desfijar' : 'Unpin'
                            : lang === 'es' ? 'Fijar' : 'Pin'}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditEditor(note)}
                          className={ACTION_BUTTON_CLASS}
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          {lang === 'es' ? 'Editar' : 'Edit'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleCopy(note)}
                          className={ACTION_BUTTON_CLASS}
                        >
                          {copied
                            ? <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                          {copied
                            ? lang === 'es' ? 'Copiado' : 'Copied'
                            : lang === 'es' ? 'Copiar' : 'Copy'}
                        </button>
                        {note.kind === 'plan' && (
                          <button
                            type="button"
                            onClick={() => openGoalForm(note)}
                            className={ACTION_BUTTON_CLASS}
                          >
                            {lang === 'es' ? 'Crear meta de ahorro' : 'Create savings goal'}
                          </button>
                        )}
                        {confirmingDelete ? (
                          <span className="ml-auto inline-flex flex-wrap items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleConfirmDelete(note.id)}
                              className="min-h-[34px] rounded-md px-2 text-[11px] font-semibold text-[var(--accent-terracotta)] hover:bg-[var(--accent-terracotta-soft)]"
                            >
                              {lang === 'es' ? 'Confirmar' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="min-h-[34px] rounded-md px-2 text-[11px] font-semibold text-[var(--text-secondary)]"
                            >
                              {lang === 'es' ? 'Cancelar' : 'Cancel'}
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(note.id)}
                            className={`${DANGER_BUTTON_CLASS} ml-auto`}
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            {lang === 'es' ? 'Eliminar' : 'Delete'}
                          </button>
                        )}
                      </div>
                      {goalOpen && (
                        <form
                          onSubmit={handleCreateGoal}
                          className="mt-2 space-y-2 border-t border-[var(--border-hairline)] pt-2"
                        >
                          <label className="block min-w-0 text-[11px] text-[var(--text-secondary)]">
                            {lang === 'es' ? 'Nombre de la meta' : 'Goal name'}
                            <input
                              required
                              maxLength={120}
                              value={goalTitle}
                              onChange={(event) => setGoalTitle(event.target.value)}
                              className="mt-1 min-h-[38px] w-full min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 text-xs"
                            />
                          </label>
                          <label className="block min-w-0 text-[11px] text-[var(--text-secondary)]">
                            {lang === 'es' ? `Monto objetivo (${currency})` : `Target amount (${currency})`}
                            <input
                              required
                              type="number"
                              inputMode="decimal"
                              min="0.01"
                              step="0.01"
                              value={goalTarget}
                              onChange={(event) => setGoalTarget(event.target.value)}
                              className="mt-1 min-h-[38px] w-full min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 text-xs"
                            />
                          </label>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="submit"
                              className="fm-btn-gradient min-h-[36px] rounded-lg px-3 text-[11px] font-semibold"
                            >
                              {lang === 'es' ? 'Guardar meta' : 'Save goal'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setGoalNoteId(null);
                                setGoalTitle('');
                                setGoalTarget('');
                              }}
                              className="min-h-[36px] rounded-lg px-3 text-[11px] font-semibold text-[var(--text-secondary)]"
                            >
                              {lang === 'es' ? 'Cancelar' : 'Cancel'}
                            </button>
                          </div>
                        </form>
                      )}
                    </li>
                  );
                })}
              </ul>
              {filteredNotes.length > visibleCount && (
                <button
                  type="button"
                  onClick={() => setVisibleCount((current) => current + PAGE_SIZE)}
                  className="fm-btn-secondary mt-3 min-h-[38px] w-full rounded-lg px-3 text-xs font-semibold"
                >
                  {lang === 'es'
                    ? `Mostrar más (${filteredNotes.length - visibleCount})`
                    : `Show more (${filteredNotes.length - visibleCount})`}
                </button>
              )}
            </>
          )}
            </>
          )}
        </div>

        {!editorMode && (
          <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3.5 sm:px-5 sm:py-4">
            <button
              type="button"
              onClick={handleExport}
              disabled={exportNotes.length === 0}
              className="fm-btn-secondary inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              {hasActiveFilters
                ? lang === 'es'
                  ? `Exportar visibles (${filteredNotes.length})`
                  : `Export visible (${filteredNotes.length})`
                : lang === 'es'
                  ? 'Exportar todas (.md)'
                  : 'Export all (.md)'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="fm-btn-gradient min-h-[40px] rounded-lg px-4 text-xs font-semibold"
            >
              {lang === 'es' ? 'Cerrar' : 'Close'}
            </button>
          </footer>
        )}
      </div>
    </div>
  ), document.body);
};
