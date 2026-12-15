import {afterEach, describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_FEEDBACK_MESSAGE_LENGTH,
  MAX_FEEDBACK_NOTES,
  formatFeedbackShareText,
  readFeedbackNotes,
  saveFeedbackNotes,
  type FeedbackNote,
} from './feedbackService';
import {storageRepository} from './storageService';

const globalRecord = globalThis as Record<string, unknown>;
const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');

function fakeWindow() {
  const values = new Map<string, string>();
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      localStorage: {
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => values.set(key, value),
        removeItem: (key: string) => values.delete(key),
      },
    },
  });
  return values;
}

function makeNote(index: number, message = `Comment ${index}`): FeedbackNote {
  return {
    id: `note-${index}`,
    category: 'idea',
    message,
    createdAtIso: '2026-12-15T12:00:00.000Z',
    language: 'en',
  };
}

afterEach(() => {
  if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow);
  else delete globalRecord.window;
});

describe('feedbackService', () => {
  it('saves, reads, and sanitizes local comments', () => {
    const values = fakeWindow();
    const unsafe = {
      ...makeNote(1, '  A comment\r\nwith controls\u0000  '),
      category: 'unknown',
    } as unknown as FeedbackNote;
    const valid = makeNote(2, '  A comment\r\nwith controls\u0000  ');

    const saved = saveFeedbackNotes([unsafe, valid]);

    assert.deepEqual(saved.map((note) => note.id), ['note-2']);
    assert.equal(saved[0].message, 'A comment\nwith controls');
    assert.deepEqual(readFeedbackNotes(), saved);
    assert.ok(values.has('finmentor_feedback_notes_v1'));
  });

  it('limits comments to 30 and each message to 1000 characters', () => {
    fakeWindow();
    const notes = Array.from({length: MAX_FEEDBACK_NOTES + 5}, (_, index) =>
      makeNote(index, 'x'.repeat(MAX_FEEDBACK_MESSAGE_LENGTH + 20)),
    );

    const saved = saveFeedbackNotes(notes);

    assert.equal(saved.length, MAX_FEEDBACK_NOTES);
    assert.equal(saved[0].message.length, MAX_FEEDBACK_MESSAGE_LENGTH);
  });

  it('shares only the category, comment, app version, and language', () => {
    const text = formatFeedbackShareText(makeNote(1, 'The page is easy to use.'), 'en');

    assert.match(text, /FinMentor 0\.1\.0/);
    assert.match(text, /Language: English/);
    assert.match(text, /Category: Idea/);
    assert.match(text, /Comment: The page is easy to use\./);
    assert.doesNotMatch(text, /balance|transaction|salary|account|Alex/i);
  });

  it('clears saved comments when all local data is removed', async () => {
    const values = fakeWindow();
    saveFeedbackNotes([makeNote(1)]);
    assert.ok(values.has('finmentor_feedback_notes_v1'));

    await storageRepository.wipeAll();

    assert.equal(values.has('finmentor_feedback_notes_v1'), false);
    assert.deepEqual(readFeedbackNotes(), []);
  });
});
