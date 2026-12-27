import {afterEach, describe, it} from 'node:test';
import assert from 'node:assert/strict';
import type {MentorCitation} from '../types/finance';
import type {TutorExchange, TutorSavedNote, TutorSession} from './tutorSessionService';
import {
  buildTutorSituationSummary,
  clearTutorSession,
  createEmptyTutorSession,
  MAX_TUTOR_EXCHANGES,
  MAX_TUTOR_NOTES,
  readTutorSession,
  sanitizeTutorNote,
  sanitizeTutorSession,
  saveTutorSession,
} from './tutorSessionService';
import {storageRepository} from './storageService';
import {PERSONA_PRESETS} from './personasData';

const LOCAL_KEY = 'finmentor_tutor_session_v1';
const globalRecord = globalThis as Record<string, unknown>;

function makeExchange(index: number): TutorExchange {
  return {
    id: `exchange_${index}`,
    mode: 'concept_teacher',
    question: `Question ${index}`,
    response: {
      answer: `Answer ${index}`,
      keyTakeaways: [`Takeaway ${index}`],
      mathHighlight: '',
      source: 'offline_deterministic',
    },
    createdAtIso: new Date(Date.UTC(2026, 0, 1 + index)).toISOString(),
    contextTab: 'teacher',
  };
}

function makeNote(index: number): TutorSavedNote {
  return {
    id: `note_${index}`,
    title: `Note ${index}`,
    body: `Saved detail ${index}`,
    kind: index % 2 === 0 ? 'note' : 'plan',
    createdAtIso: new Date(Date.UTC(2026, 0, 1 + index)).toISOString(),
  };
}

function fakeWindow() {
  const store = new Map<string, string>();
  globalRecord.window = {
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
    },
  };
  return store;
}

afterEach(() => {
  delete globalRecord.window;
});

describe('tutorSessionService', () => {
  it('reads and saves the shared Tutor session safely', () => {
    fakeWindow();
    assert.deepEqual(readTutorSession(), createEmptyTutorSession());

    const session: TutorSession = {
      exchanges: [makeExchange(1)],
      activeMode: 'habit_coach',
      notes: [makeNote(1)],
    };
    saveTutorSession(session);
    assert.deepEqual(readTutorSession(), session);
  });

  it('sanitizes malformed exchanges, notes, modes, and tabs', () => {
    const session = sanitizeTutorSession({
      exchanges: [
        makeExchange(1),
        {...makeExchange(2), contextTab: 'unknown'},
        {...makeExchange(3), response: {answer: 'bad source', keyTakeaways: [], mathHighlight: '', source: 'unknown'}},
        {...makeExchange(4), createdAtIso: 'not-a-date'},
      ],
      activeMode: 'unknown',
      notes: [
        makeNote(1),
        {...makeNote(2), kind: 'unknown'},
        {...makeNote(3), body: ' '.repeat(2)},
      ],
    });

    assert.deepEqual(session.exchanges.map((exchange) => exchange.id), ['exchange_1']);
    assert.equal(session.activeMode, 'concept_teacher');
    assert.deepEqual(session.notes.map((note) => note.id), ['note_1']);
  });

  it('preserves structured citations while dropping malformed entries', () => {
    const withCitations = makeExchange(1);
    withCitations.response.citations = [
      {
        id: 'css-rates',
        title: 'CSS employee contribution rates',
        version: '2026-01',
        effectiveDate: '2026-01-01',
        sourceTitle: 'Official payroll guide',
        score: 0.92,
      },
      {id: 'fallback', sourceTitle: 'Fallback guide title'},
      {id: 'blank', title: '   '},
    ] as unknown as MentorCitation[];
    const legacy = makeExchange(2);
    legacy.response = {
      answer: 'Legacy answer',
      keyTakeaways: [],
      mathHighlight: '',
      source: 'offline_deterministic',
    };

    const session = sanitizeTutorSession({
      exchanges: [withCitations, legacy],
      activeMode: 'concept_teacher',
      notes: [],
    });

    assert.deepEqual(session.exchanges[0].response.citations, [
      {
        id: 'css-rates',
        title: 'CSS employee contribution rates',
        version: '2026-01',
        effectiveDate: '2026-01-01',
        sourceTitle: 'Official payroll guide',
        score: 0.92,
      },
      {id: 'fallback', title: 'Fallback guide title', sourceTitle: 'Fallback guide title'},
    ]);
    assert.equal('citations' in session.exchanges[1].response, false);
  });

  it('sanitizes legacy notes without adding optional fields', () => {
    const legacy = makeNote(1);
    const sanitized = sanitizeTutorNote(legacy);

    assert.ok(sanitized);
    assert.deepEqual(sanitized, legacy);
    assert.equal('pinned' in sanitized, false);
    assert.equal('updatedAtIso' in sanitized, false);

    const session = sanitizeTutorSession({
      exchanges: [],
      activeMode: 'concept_teacher',
      notes: [legacy],
    });
    assert.deepEqual(session.notes, [legacy]);
  });

  it('keeps a valid updated timestamp and only pins notes explicitly pinned', () => {
    const legacy = makeNote(1);
    const sanitized = sanitizeTutorNote({
      ...legacy,
      updatedAtIso: '2026-02-03T10:20:30.000Z',
      pinned: true,
    });

    assert.ok(sanitized);
    assert.equal(sanitized.pinned, true);
    assert.equal(sanitized.updatedAtIso, '2026-02-03T10:20:30.000Z');
    assert.deepEqual(sanitizeTutorNote({...legacy, pinned: false, updatedAtIso: 'not-a-date'}), legacy);
    assert.equal(sanitizeTutorNote({...legacy, id: 'bad id'}), null);
  });

  it('caps saved history at 25 exchanges and 40 notes', () => {
    fakeWindow();
    const saved = saveTutorSession({
      exchanges: Array.from({length: MAX_TUTOR_EXCHANGES + 5}, (_, index) => makeExchange(index)),
      activeMode: 'bank_offer',
      notes: Array.from({length: MAX_TUTOR_NOTES + 5}, (_, index) => makeNote(index)),
    });

    assert.equal(saved.exchanges.length, MAX_TUTOR_EXCHANGES);
    assert.equal(saved.notes.length, MAX_TUTOR_NOTES);
    assert.equal(readTutorSession().exchanges.length, MAX_TUTOR_EXCHANGES);
    assert.equal(readTutorSession().notes.length, MAX_TUTOR_NOTES);
  });

  it('clears the saved session', () => {
    fakeWindow();
    saveTutorSession({exchanges: [makeExchange(1)], activeMode: 'concept_teacher', notes: [makeNote(1)]});
    clearTutorSession();
    assert.deepEqual(readTutorSession(), createEmptyTutorSession());
  });

  it('clears Tutor history when all workspace data is erased', async () => {
    const store = fakeWindow();
    saveTutorSession({exchanges: [makeExchange(1)], activeMode: 'concept_teacher', notes: [makeNote(1)]});
    assert.ok(store.has(LOCAL_KEY));

    await storageRepository.clearAll();

    assert.deepEqual(readTutorSession(), createEmptyTutorSession());
    assert.equal(store.has(LOCAL_KEY), false);
  });

  it('builds a repeatable summary without profile identity', () => {
    const state = structuredClone(PERSONA_PRESETS[0].state);
    state.profile.name = 'Private profile name';
    const first = buildTutorSituationSummary(state, 'en');
    const second = buildTutorSituationSummary(state, 'en');

    assert.equal(first, second);
    assert.match(first, /Estimated monthly income/);
    assert.doesNotMatch(first, /Private profile name/);
  });
});
