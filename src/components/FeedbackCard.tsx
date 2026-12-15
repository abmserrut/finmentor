import React, {useState} from 'react';
import {Copy, Mail, MessageSquare, Trash2} from 'lucide-react';
import type {LanguageCode} from '../types/finance';
import {
  formatFeedbackShareText,
  readFeedbackNotes,
  saveFeedbackNotes,
  type FeedbackCategory,
  type FeedbackNote,
} from '../services/feedbackService';

interface FeedbackCardProps {
  lang: LanguageCode;
  localOnly: boolean;
}

const CATEGORY_LABELS: Record<FeedbackCategory, Record<LanguageCode, string>> = {
  idea: {es: 'Idea', en: 'Idea'},
  bug: {es: 'Algo no funciona', en: 'Something is not working'},
  experience: {es: 'Mi experiencia', en: 'My experience'},
};

export const FeedbackCard: React.FC<FeedbackCardProps> = ({lang, localOnly}) => {
  const es = lang === 'es';
  const [category, setCategory] = useState<FeedbackCategory>('idea');
  const [message, setMessage] = useState('');
  const [notes, setNotes] = useState(readFeedbackNotes);
  const [status, setStatus] = useState('');

  const handleSave = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!message.trim()) {
      setStatus(es ? 'Escribe un comentario antes de guardarlo.' : 'Write a comment before saving it.');
      return;
    }
    const note: FeedbackNote = {
      id: `feedback-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      category,
      message,
      createdAtIso: new Date().toISOString(),
      language: lang,
    };
    const nextNotes = saveFeedbackNotes([note, ...notes]);
    setNotes(nextNotes);
    setMessage('');
    const saved = readFeedbackNotes().some((item) => item.id === note.id);
    setStatus(
      saved
        ? es ? 'Comentario guardado en este equipo.' : 'Comment saved on this device.'
        : es ? 'No pudimos guardarlo en este equipo.' : 'We could not save it on this device.',
    );
  };

  const copyNote = async (note: FeedbackNote) => {
    const text = formatFeedbackShareText(note, lang);
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard_unavailable');
      await navigator.clipboard.writeText(text);
      setStatus(es ? 'Comentario copiado.' : 'Comment copied.');
    } catch {
      setStatus(es ? 'No pudimos copiarlo en este momento.' : 'We could not copy it right now.');
    }
  };

  const deleteNote = (id: string) => {
    saveFeedbackNotes(notes.filter((note) => note.id !== id));
    const remainingNotes = readFeedbackNotes();
    setNotes(remainingNotes);
    setStatus(
      remainingNotes.some((note) => note.id === id)
        ? es ? 'No pudimos eliminarlo en este equipo.' : 'We could not delete it from this device.'
        : es ? 'Comentario eliminado.' : 'Comment deleted.',
    );
  };

  const shareHref = (note: FeedbackNote) =>
    `mailto:?subject=${encodeURIComponent(es ? 'Comentario para FinMentor' : 'FinMentor feedback')}&body=${encodeURIComponent(formatFeedbackShareText(note, lang))}`;

  return (
    <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]">
          <MessageSquare className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <h2 className="font-display text-lg font-bold">
            {es ? 'Cuéntanos tu experiencia' : 'Share your experience'}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
            {es
              ? 'Tus comentarios se guardan en este equipo. Al compartirlos solo incluimos la categoría, tu comentario y el idioma de la aplicación. Nunca añadimos saldos ni movimientos.'
              : 'Your comments are saved on this device. Sharing includes only the category, your comment, and the app language. Balances and activity are never added.'}
            {!localOnly && (es
              ? ' Puedes revisar el texto antes de enviarlo desde tu correo.'
              : ' You can review the text before sending it from your email app.')}
          </p>
        </div>
      </div>

      <form onSubmit={handleSave} className="mt-4 space-y-3">
        <div>
          <label htmlFor="feedback-category" className="block text-xs font-semibold text-[var(--text-secondary)]">
            {es ? 'Tipo de comentario' : 'Comment type'}
          </label>
          <select
            id="feedback-category"
            value={category}
            onChange={(event) => setCategory(event.target.value as FeedbackCategory)}
            className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3 text-sm"
          >
            {(Object.keys(CATEGORY_LABELS) as FeedbackCategory[]).map((item) => (
              <option key={item} value={item}>{CATEGORY_LABELS[item][lang]}</option>
            ))}
          </select>
        </div>
        <div>
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="feedback-message" className="text-xs font-semibold text-[var(--text-secondary)]">
              {es ? 'Comentario' : 'Comment'}
            </label>
            <span className="text-[11px] tabular-nums text-[var(--text-muted)]">
              {message.length}/1000
            </span>
          </div>
          <textarea
            id="feedback-message"
            value={message}
            maxLength={1000}
            rows={4}
            onChange={(event) => setMessage(event.target.value)}
            placeholder={es ? '¿Qué te gustaría contarnos?' : 'What would you like us to know?'}
            className="mt-1.5 min-h-[112px] w-full resize-y rounded-xl border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3 py-2.5 text-sm"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="submit"
            className="fm-btn-gradient fm-gradient-border inline-flex min-h-[40px] items-center justify-center rounded-xl px-4 text-xs font-semibold"
          >
            {es ? 'Guardar comentario' : 'Save comment'}
          </button>
          <button
            type="button"
            onClick={() => {
              const trimmed = message.trim();
              if (!trimmed) {
                setStatus(es ? 'Escribe un comentario antes de copiarlo.' : 'Write a comment before copying it.');
                return;
              }
              void copyNote({
                id: 'draft',
                category,
                message: trimmed,
                createdAtIso: new Date().toISOString(),
                language: lang,
              });
            }}
            className="fm-btn-secondary inline-flex min-h-[40px] items-center gap-2 rounded-xl px-3.5 text-xs font-semibold"
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            {es ? 'Copiar comentario' : 'Copy comment'}
          </button>
        </div>
      </form>

      <p role="status" aria-live="polite" className="mt-2 min-h-4 text-xs text-[var(--accent-emerald)]">
        {status}
      </p>

      {notes.length > 0 && (
        <div className="mt-3 border-t border-[var(--border-hairline)] pt-3">
          <h3 className="text-xs font-semibold text-[var(--text-primary)]">
            {es ? 'Comentarios guardados en este equipo' : 'Comments saved on this device'}
          </h3>
          <ul className="mt-2 space-y-2">
            {notes.map((note) => (
              <li key={note.id} className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-[var(--accent-emerald)]">
                      {CATEGORY_LABELS[note.category][lang]}
                    </p>
                    <p className="mt-1 whitespace-pre-wrap break-words text-xs text-[var(--text-primary)]">
                      {note.message}
                    </p>
                  </div>
                  <time className="shrink-0 text-[10px] text-[var(--text-muted)]">
                    {new Intl.DateTimeFormat(lang === 'es' ? 'es-419' : 'en-US').format(new Date(note.createdAtIso))}
                  </time>
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void copyNote(note)}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--border-control)] px-2.5 text-[11px] font-semibold text-[var(--text-secondary)]"
                  >
                    <Copy className="h-3 w-3" aria-hidden="true" />
                    {es ? 'Copiar' : 'Copy'}
                  </button>
                  {!localOnly && (
                    <a
                      href={shareHref(note)}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--border-control)] px-2.5 text-[11px] font-semibold text-[var(--text-secondary)]"
                    >
                      <Mail className="h-3 w-3" aria-hidden="true" />
                      {es ? 'Abrir correo' : 'Open email'}
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => deleteNote(note.id)}
                    aria-label={es ? 'Eliminar comentario' : 'Delete comment'}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--border-control)] px-2.5 text-[11px] font-semibold text-[var(--text-secondary)]"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                    {es ? 'Eliminar' : 'Delete'}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};
