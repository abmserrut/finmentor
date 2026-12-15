import type {LanguageCode} from '../types/finance';

export type FeedbackCategory = 'idea' | 'bug' | 'experience';

export interface FeedbackNote {
  id: string;
  category: FeedbackCategory;
  message: string;
  createdAtIso: string;
  language: LanguageCode;
}

export const MAX_FEEDBACK_NOTES = 30;
export const MAX_FEEDBACK_MESSAGE_LENGTH = 1000;
const FEEDBACK_STORAGE_KEY = 'finmentor_feedback_notes_v1';
const FEEDBACK_CATEGORIES: FeedbackCategory[] = ['idea', 'bug', 'experience'];

function sanitizeMessage(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, MAX_FEEDBACK_MESSAGE_LENGTH);
}

function sanitizeNote(value: unknown): FeedbackNote | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const id = typeof record.id === 'string' ? record.id.trim().replace(/[^a-zA-Z0-9._:-]/g, '').slice(0, 100) : '';
  const category = FEEDBACK_CATEGORIES.includes(record.category as FeedbackCategory)
    ? (record.category as FeedbackCategory)
    : null;
  const message = sanitizeMessage(record.message);
  const isoTimestamp = typeof record.createdAtIso === 'string' ? record.createdAtIso : '';
  const timestamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/.test(isoTimestamp)
    ? Date.parse(isoTimestamp)
    : Number.NaN;
  const language: LanguageCode = record.language === 'en' ? 'en' : 'es';

  if (!id || !category || !message || !Number.isFinite(timestamp)) return null;

  return {
    id,
    category,
    message,
    createdAtIso: new Date(timestamp).toISOString(),
    language,
  };
}

function sanitizeNotes(value: unknown): FeedbackNote[] {
  if (!Array.isArray(value)) return [];
  const notes: FeedbackNote[] = [];
  const seenIds = new Set<string>();
  for (const item of value) {
    const note = sanitizeNote(item);
    if (!note || seenIds.has(note.id)) continue;
    notes.push(note);
    seenIds.add(note.id);
    if (notes.length >= MAX_FEEDBACK_NOTES) break;
  }
  return notes;
}

export function readFeedbackNotes(): FeedbackNote[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(FEEDBACK_STORAGE_KEY);
    if (!raw || raw.length > 80_000) return [];
    return sanitizeNotes(JSON.parse(raw) as unknown);
  } catch {
    return [];
  }
}

export function saveFeedbackNotes(notes: readonly FeedbackNote[]): FeedbackNote[] {
  const cleanNotes = sanitizeNotes(notes);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify(cleanNotes));
    }
  } catch {
    // Keep the cleaned notes available to the current view when storage is unavailable.
  }
  return cleanNotes;
}

export function clearFeedbackNotes(): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(FEEDBACK_STORAGE_KEY);
    }
  } catch {
    // Ignore unavailable local storage.
  }
}

export function formatFeedbackShareText(note: FeedbackNote, lang: LanguageCode): string {
  const cleanNote = sanitizeNote(note);
  if (!cleanNote) return '';
  const categoryLabels: Record<FeedbackCategory, Record<LanguageCode, string>> = {
    idea: {es: 'Idea', en: 'Idea'},
    bug: {es: 'Problema', en: 'Issue'},
    experience: {es: 'Experiencia', en: 'Experience'},
  };

  if (lang === 'es') {
    return [
      'FinMentor 0.1.0',
      'Idioma: Español',
      `Categoría: ${categoryLabels[cleanNote.category].es}`,
      `Comentario: ${cleanNote.message}`,
    ].join('\n');
  }

  return [
    'FinMentor 0.1.0',
    'Language: English',
    `Category: ${categoryLabels[cleanNote.category].en}`,
    `Comment: ${cleanNote.message}`,
  ].join('\n');
}
