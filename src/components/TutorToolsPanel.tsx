import React, {lazy, Suspense, useEffect, useMemo, useRef, useState} from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  FileText,
  Pencil,
  Pin,
  PinOff,
  Plus,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import type {AppState, MentorMode} from '../types/finance';
import {MediaAttachmentsPanel} from './MediaAttachmentsPanel';
import {
  buildTutorSituationSummary,
  type TutorSavedNote,
} from '../services/tutorSessionService';
import {getTutorNotesErrorCopy, sortTutorNotes, type TutorNotesErrorCode} from '../services/tutorNotesVaultService';
import {formatLocalizedDate} from '../services/dateService';
import type {TutorNotesLibraryInitialMode} from './TutorNotesLibraryModal';

const SIDEBAR_NOTES_LIMIT = 3;

const TutorNotesLibraryModal = lazy(() =>
  import('./TutorNotesLibraryModal').then((module) => ({default: module.TutorNotesLibraryModal})),
);

interface TutorToolsPanelProps {
  state: AppState;
  notes: TutorSavedNote[];
  onAskTutor: (prompt: string, mode: MentorMode) => void;
  onSaveNote: (note: TutorSavedNote) => void;
  onDeleteNote: (id: string) => void;
  onNavigateSimulator: () => void;
  onCreateSavingsGoal: (title: string, targetAmount: number) => void;
  onReferenceAttachment: (prompt: string) => void;
  notesError?: TutorNotesErrorCode | null;
  onClearNotesError?: () => void;
}

export const TutorToolsPanel: React.FC<TutorToolsPanelProps> = ({
  state,
  notes,
  onAskTutor,
  onSaveNote,
  onDeleteNote,
  onNavigateSimulator,
  onCreateSavingsGoal,
  onReferenceAttachment,
  notesError = null,
  onClearNotesError,
}) => {
  const lang = state.profile.language;
  const [summary, setSummary] = useState('');
  const [goalNoteId, setGoalNoteId] = useState<string | null>(null);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [offerAmount, setOfferAmount] = useState('');
  const [offerMonths, setOfferMonths] = useState('');
  const [offerApr, setOfferApr] = useState('');
  const [offerInstallment, setOfferInstallment] = useState('');
  const [offerError, setOfferError] = useState('');
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [libraryMode, setLibraryMode] = useState<TutorNotesLibraryInitialMode>('list');
  const [expandedNoteIds, setExpandedNoteIds] = useState<Set<string>>(new Set());
  const [confirmDeleteNoteId, setConfirmDeleteNoteId] = useState<string | null>(null);
  const [copiedNoteId, setCopiedNoteId] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const visibleNotes = useMemo(
    () => sortTutorNotes(notes).slice(0, SIDEBAR_NOTES_LIMIT),
    [notes],
  );

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const makeNote = (title: string, body: string, kind: 'note' | 'plan'): TutorSavedNote => ({
    id: typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `tutor_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    title: title.slice(0, 120),
    body: body.slice(0, 6_000),
    kind,
    createdAtIso: new Date().toISOString(),
  });

  const handleSummarize = () => {
    setSummary(buildTutorSituationSummary(state, lang));
  };

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Copy is optional when clipboard access is unavailable.
    }
  };

  const handleCopyNote = async (note: TutorSavedNote) => {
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

  const openLibrary = (mode: TutorNotesLibraryInitialMode) => {
    setLibraryMode(mode);
    setLibraryOpen(true);
  };

  const toggleNoteExpanded = (id: string) => {
    setExpandedNoteIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleConfirmDeleteNote = (id: string) => {
    onDeleteNote(id);
    setConfirmDeleteNoteId(null);
    if (goalNoteId === id) {
      setGoalNoteId(null);
      setGoalTitle('');
      setGoalTarget('');
    }
    setExpandedNoteIds((current) => {
      if (!current.has(id)) return current;
      const next = new Set(current);
      next.delete(id);
      return next;
    });
  };

  const handleSaveSummary = () => {
    if (!summary) return;
    onSaveNote(makeNote(
      lang === 'es' ? 'Resumen de mi situación' : 'My situation summary',
      summary,
      'note',
    ));
  };

  const handleOfferReview = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const amount = Number(offerAmount);
    const months = Number(offerMonths);
    const apr = offerApr ? Number(offerApr) : null;
    const installment = offerInstallment ? Number(offerInstallment) : null;
    if (
      !Number.isFinite(amount) || amount <= 0 || !Number.isInteger(months) || months <= 0 ||
      (apr === null && installment === null) ||
      (apr !== null && (!Number.isFinite(apr) || apr <= 0)) ||
      (installment !== null && (!Number.isFinite(installment) || installment <= 0))
    ) {
      setOfferError(
        lang === 'es'
          ? 'Indica un monto, un plazo y una tasa anual o una cuota mensual válidos.'
          : 'Enter a valid amount, term, and either an annual rate or monthly payment.',
      );
      return;
    }
    setOfferError('');
    const details = [
      `${lang === 'es' ? 'monto' : 'amount'} ${state.profile.currency} ${amount}`,
      `${lang === 'es' ? 'plazo' : 'term'} ${months} ${lang === 'es' ? 'meses' : 'months'}`,
      apr !== null ? `${lang === 'es' ? 'tasa anual' : 'annual rate'} ${apr}%` : '',
      installment !== null
        ? `${lang === 'es' ? 'cuota mensual' : 'monthly payment'} ${state.profile.currency} ${installment}`
        : '',
    ].filter(Boolean).join(', ');
    const prompt = lang === 'es'
      ? `Revisa esta oferta bancaria antes de firmar: ${details}. Calcula el costo total aproximado, señala los riesgos y dime qué debo confirmar.`
      : `Review this bank offer before I sign: ${details}. Estimate the total cost, flag the risks, and tell me what to confirm.`;
    onAskTutor(prompt, 'bank_offer');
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

  return (
    <aside className="min-w-0 space-y-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5">
      <h2 className="font-display text-lg font-semibold">
        {lang === 'es' ? 'Herramientas del Tutor' : 'Tutor tools'}
      </h2>

      <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[var(--accent-emerald)]" aria-hidden="true" />
          <h3 className="text-xs font-semibold">
            {lang === 'es' ? 'Resumen rápido' : 'Quick summary'}
          </h3>
        </div>
        <p className="mt-1.5 text-[11px] leading-relaxed text-[var(--text-secondary)]">
          {lang === 'es'
            ? 'Reúne cifras aproximadas de tu situación sin incluir datos personales.'
            : 'Bring together estimated figures without including personal details.'}
        </p>
        <button
          type="button"
          onClick={handleSummarize}
          className="fm-btn-secondary mt-3 min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold"
        >
          {lang === 'es' ? 'Resumir mi situación' : 'Summarize my situation'}
        </button>
        {summary && (
          <div className="mt-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
            <p className="whitespace-pre-line text-[11px] leading-relaxed text-[var(--text-secondary)]">{summary}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" onClick={() => void handleCopy(summary)} className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-semibold text-[var(--accent-emerald)] hover:bg-[var(--accent-emerald-soft)]">
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                {lang === 'es' ? 'Copiar' : 'Copy'}
              </button>
              <button type="button" onClick={handleSaveSummary} className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-semibold text-[var(--accent-emerald)] hover:bg-[var(--accent-emerald-soft)]">
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                {lang === 'es' ? 'Guardar como nota' : 'Save as note'}
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
        <h3 className="text-xs font-semibold">
          {lang === 'es' ? 'Revisar oferta o impacto' : 'Review an offer or impact'}
        </h3>
        <details className="mt-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
          <summary className="cursor-pointer text-xs font-semibold text-[var(--text-primary)]">
            {lang === 'es' ? 'Revisar una oferta en un toque' : 'Check an offer in one step'}
          </summary>
          <form onSubmit={handleOfferReview} className="mt-3 space-y-2.5">
            <div className="grid min-w-0 grid-cols-2 gap-2">
              <label className="min-w-0 text-[11px] text-[var(--text-secondary)]">
                {lang === 'es' ? `Monto (${state.profile.currency})` : `Amount (${state.profile.currency})`}
                <input type="number" inputMode="decimal" min="0.01" step="any" value={offerAmount} onChange={(event) => setOfferAmount(event.target.value)} className="mt-1 min-h-[38px] w-full min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 text-xs" />
              </label>
              <label className="min-w-0 text-[11px] text-[var(--text-secondary)]">
                {lang === 'es' ? 'Plazo (meses)' : 'Term (months)'}
                <input type="number" inputMode="numeric" min="1" step="1" value={offerMonths} onChange={(event) => setOfferMonths(event.target.value)} className="mt-1 min-h-[38px] w-full min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 text-xs" />
              </label>
              <label className="min-w-0 text-[11px] text-[var(--text-secondary)]">
                {lang === 'es' ? 'Tasa anual (%)' : 'Annual rate (%)'}
                <input type="number" inputMode="decimal" min="0.01" step="any" value={offerApr} onChange={(event) => setOfferApr(event.target.value)} className="mt-1 min-h-[38px] w-full min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 text-xs" />
              </label>
              <label className="min-w-0 text-[11px] text-[var(--text-secondary)]">
                {lang === 'es' ? `Cuota mensual (${state.profile.currency})` : `Monthly payment (${state.profile.currency})`}
                <input type="number" inputMode="decimal" min="0.01" step="any" value={offerInstallment} onChange={(event) => setOfferInstallment(event.target.value)} className="mt-1 min-h-[38px] w-full min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 text-xs" />
              </label>
            </div>
            <p className="text-[11px] text-[var(--text-muted)]">
              {lang === 'es' ? 'Completa la tasa anual o la cuota mensual.' : 'Enter either the annual rate or monthly payment.'}
            </p>
            {offerError && <p role="alert" className="text-[11px] text-[var(--accent-terracotta)]">{offerError}</p>}
            <button type="submit" className="fm-btn-secondary min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold">
              {lang === 'es' ? 'Analizar oferta' : 'Review offer'}
            </button>
          </form>
        </details>
        <button type="button" onClick={onNavigateSimulator} className="mt-2 min-h-[38px] text-left text-xs font-semibold text-[var(--accent-emerald)] underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]">
          {lang === 'es' ? 'Calcular impacto en Simulador' : 'Calculate impact in Simulator'}
        </button>
      </section>

      <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <h3 className="break-words text-xs font-semibold">
              {lang === 'es' ? 'Notas y planes' : 'Notes and plans'}
            </h3>
            <span className="text-[11px] text-[var(--text-muted)]">{notes.length}</span>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => openLibrary('create')}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-md px-2 text-[11px] font-semibold text-[var(--accent-emerald)] hover:bg-[var(--accent-emerald-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              {lang === 'es' ? 'Nueva' : 'New'}
            </button>
            {notes.length > 0 && (
              <button
                type="button"
                onClick={() => openLibrary('list')}
                className="min-h-[32px] rounded-md px-2 text-[11px] font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
              >
                {lang === 'es' ? 'Ver todas' : 'View all'}
              </button>
            )}
          </div>
        </div>
        {notesError && (
          <div
            role="alert"
            className="mt-2 flex items-start justify-between gap-2 rounded-lg border border-[var(--accent-terracotta)]/30 bg-[var(--accent-terracotta-soft)] p-2.5 text-[11px] leading-relaxed text-[var(--accent-terracotta)]"
          >
            <p className="min-w-0 break-words">{getTutorNotesErrorCopy(notesError, lang)}</p>
            {onClearNotesError && (
              <button
                type="button"
                onClick={onClearNotesError}
                aria-label={lang === 'es' ? 'Descartar aviso' : 'Dismiss notice'}
                className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-terracotta)]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        )}
        {notes.length === 0 ? (
          <p className="mt-2 rounded-lg bg-[var(--bg-surface)] p-3 text-[11px] text-[var(--text-muted)]">
            {lang === 'es' ? 'Las notas y planes que guardes aparecerán aquí.' : 'Saved notes and plans will appear here.'}
          </p>
        ) : (
          <>
            <ul className="mt-2 space-y-2">
              {visibleNotes.map((note) => {
                const isPinned = note.pinned === true;
                const expanded = expandedNoteIds.has(note.id);
                const dateSource = note.updatedAtIso && note.updatedAtIso !== note.createdAtIso
                  ? note.updatedAtIso
                  : note.createdAtIso;
                const dateLabel = formatLocalizedDate(dateSource, state.profile.region, lang);
                const copied = copiedNoteId === note.id;
                const confirmingDelete = confirmDeleteNoteId === note.id;
                const bodyId = `tutor-sidebar-note-${note.id}`;

                return (
                  <li key={note.id} className="min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
                    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--accent-emerald)]">
                        {note.kind === 'plan' ? 'Plan' : lang === 'es' ? 'Nota' : 'Note'}
                      </p>
                      {isPinned && (
                        <Pin
                          className="h-3 w-3 text-[var(--accent-emerald)]"
                          aria-label={lang === 'es' ? 'Fijada' : 'Pinned'}
                        />
                      )}
                      <span className="ml-auto text-[10px] text-[var(--text-muted)]">{dateLabel}</span>
                    </div>
                    <h4 className="mt-1 break-words text-xs font-semibold">{note.title}</h4>
                    <p
                      id={bodyId}
                      className={`mt-1 whitespace-pre-line break-words text-[11px] leading-relaxed text-[var(--text-secondary)] ${
                        expanded ? '' : 'line-clamp-2'
                      }`}
                    >
                      {note.body}
                    </p>
                    <button
                      type="button"
                      aria-expanded={expanded}
                      aria-controls={bodyId}
                      onClick={() => toggleNoteExpanded(note.id)}
                      className="mt-1 inline-flex min-h-[30px] items-center gap-1 text-[11px] font-semibold text-[var(--accent-emerald)] underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
                    >
                      {expanded
                        ? <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                        : <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />}
                      {expanded
                        ? lang === 'es' ? 'Ocultar' : 'Hide'
                        : lang === 'es' ? 'Ver detalles' : 'Show details'}
                    </button>
                    {expanded && (
                      <>
                        <div className="mt-2 flex min-w-0 flex-wrap gap-1">
                          <button
                            type="button"
                            onClick={() => void handleCopyNote(note)}
                            className="inline-flex min-h-[34px] min-w-0 items-center gap-1 rounded-md px-2 text-[11px] font-semibold text-[var(--accent-emerald)] hover:bg-[var(--accent-emerald-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
                          >
                            {copied
                              ? <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                            {copied
                              ? lang === 'es' ? 'Copiado' : 'Copied'
                              : lang === 'es' ? 'Copiar' : 'Copy'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onSaveNote({...note, pinned: note.pinned !== true})}
                            className="inline-flex min-h-[34px] min-w-0 items-center gap-1 rounded-md px-2 text-[11px] font-semibold text-[var(--accent-emerald)] hover:bg-[var(--accent-emerald-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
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
                            onClick={() => openLibrary({editId: note.id})}
                            className="inline-flex min-h-[34px] min-w-0 items-center gap-1 rounded-md px-2 text-[11px] font-semibold text-[var(--accent-emerald)] hover:bg-[var(--accent-emerald-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            {lang === 'es' ? 'Editar' : 'Edit'}
                          </button>
                          {note.kind === 'plan' && (
                            <button
                              type="button"
                              onClick={() => {
                                setGoalNoteId(note.id);
                                setGoalTitle(note.title);
                                setGoalTarget('');
                                setConfirmDeleteNoteId(null);
                              }}
                              className="inline-flex min-h-[34px] min-w-0 items-center rounded-md px-2 text-[11px] font-semibold text-[var(--accent-emerald)] hover:bg-[var(--accent-emerald-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
                            >
                              {lang === 'es' ? 'Crear meta de ahorro' : 'Create savings goal'}
                            </button>
                          )}
                          {confirmingDelete ? (
                            <span className="ml-auto inline-flex flex-wrap items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleConfirmDeleteNote(note.id)}
                                className="min-h-[34px] rounded-md px-2 text-[11px] font-semibold text-[var(--accent-terracotta)] hover:bg-[var(--accent-terracotta-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-terracotta)]"
                              >
                                {lang === 'es' ? 'Confirmar' : 'Confirm'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteNoteId(null)}
                                className="min-h-[34px] rounded-md px-2 text-[11px] font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
                              >
                                {lang === 'es' ? 'Cancelar' : 'Cancel'}
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteNoteId(note.id)}
                              className="ml-auto inline-flex min-h-[34px] min-w-0 items-center gap-1 rounded-md px-2 text-[11px] font-semibold text-[var(--text-muted)] hover:bg-[var(--accent-terracotta-soft)] hover:text-[var(--accent-terracotta)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-terracotta)]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              {lang === 'es' ? 'Eliminar' : 'Delete'}
                            </button>
                          )}
                        </div>
                        {goalNoteId === note.id && (
                          <form onSubmit={handleCreateGoal} className="mt-2 min-w-0 space-y-2 border-t border-[var(--border-hairline)] pt-2">
                            <label className="block min-w-0 text-[11px] text-[var(--text-secondary)]">
                              {lang === 'es' ? 'Nombre de la meta' : 'Goal name'}
                              <input
                                required
                                maxLength={120}
                                value={goalTitle}
                                onChange={(event) => setGoalTitle(event.target.value)}
                                className="mt-1 min-h-[38px] w-full min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 text-xs"
                              />
                            </label>
                            <label className="block min-w-0 text-[11px] text-[var(--text-secondary)]">
                              {lang === 'es' ? `Monto objetivo (${state.profile.currency})` : `Target amount (${state.profile.currency})`}
                              <input
                                required
                                type="number"
                                inputMode="decimal"
                                min="0.01"
                                step="0.01"
                                value={goalTarget}
                                onChange={(event) => setGoalTarget(event.target.value)}
                                className="mt-1 min-h-[38px] w-full min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 text-xs"
                              />
                            </label>
                            <div className="flex flex-wrap gap-2">
                              <button type="submit" className="fm-btn-gradient min-h-[36px] rounded-lg px-3 text-[11px] font-semibold">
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
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
            {notes.length > SIDEBAR_NOTES_LIMIT && (
              <button
                type="button"
                onClick={() => openLibrary('list')}
                className="fm-btn-secondary mt-2 min-h-[36px] w-full rounded-lg px-3 text-[11px] font-semibold"
              >
                {lang === 'es'
                  ? `Ver todas las notas (${notes.length})`
                  : `View all notes (${notes.length})`}
              </button>
            )}
          </>
        )}
      </section>
      <MediaAttachmentsPanel
        scope="tutor"
        lang={lang}
        region={state.profile.region}
        defaultExpanded={false}
        title={lang === 'es' ? 'Archivos de apoyo' : 'Reference files'}
        onReferenceInTutor={onReferenceAttachment}
      />
      {libraryOpen && (
        <Suspense fallback={null}>
          <TutorNotesLibraryModal
            isOpen={libraryOpen}
            onClose={() => setLibraryOpen(false)}
            notes={notes}
            lang={lang}
            region={state.profile.region}
            currency={state.profile.currency}
            initialMode={libraryMode}
            notesError={notesError}
            onClearNotesError={onClearNotesError}
            onSaveNote={onSaveNote}
            onDeleteNote={onDeleteNote}
            onCreateSavingsGoal={onCreateSavingsGoal}
          />
        </Suspense>
      )}
    </aside>
  );
};
