import {after, describe, it} from 'node:test';
import assert from 'node:assert/strict';
import type {TutorSavedNote} from './tutorSessionService';
import {
  MAX_TUTOR_VAULT_NOTES,
  TUTOR_NOTES_DB_NAME,
  clearAllTutorNotes,
  exportTutorNotesMarkdown,
  filterTutorNotes,
  isTutorNotesVaultAvailable,
  listTutorNotes,
  mergeTutorNotes,
  migrateLegacyTutorNotes,
  planTutorNotesMigration,
  putTutorNote,
  sortTutorNotes,
} from './tutorNotesVaultService';

const originalIndexedDb = Object.getOwnPropertyDescriptor(globalThis, 'indexedDB');

after(() => {
  if (originalIndexedDb) Object.defineProperty(globalThis, 'indexedDB', originalIndexedDb);
  else Reflect.deleteProperty(globalThis, 'indexedDB');
});

function makeNote(index: number, overrides: Partial<TutorSavedNote> = {}): TutorSavedNote {
  return {
    id: `note_${index}`,
    title: `Note ${index}`,
    body: `Saved detail ${index}`,
    kind: 'note',
    createdAtIso: new Date(Date.UTC(2026, 0, 1 + index)).toISOString(),
    ...overrides,
  };
}

describe('tutorNotesVaultService', () => {
  it('sorts pinned notes first and applies the documented tie breakers', () => {
    const notes: TutorSavedNote[] = [
      makeNote(1, {id: 'created', createdAtIso: '2026-02-01T00:00:00.000Z'}),
      makeNote(2, {id: 'b_tie', createdAtIso: '2026-01-15T00:00:00.000Z', updatedAtIso: '2026-02-10T00:00:00.000Z'}),
      makeNote(3, {id: 'pinned', createdAtIso: '2025-01-01T00:00:00.000Z', pinned: true}),
      makeNote(4, {id: 'updated', createdAtIso: '2025-01-01T00:00:00.000Z', updatedAtIso: '2026-03-01T00:00:00.000Z'}),
      makeNote(5, {id: 'a_tie', createdAtIso: '2026-01-15T00:00:00.000Z', updatedAtIso: '2026-02-10T00:00:00.000Z'}),
      makeNote(6, {id: 'c_newer', createdAtIso: '2026-01-20T00:00:00.000Z', updatedAtIso: '2026-02-10T00:00:00.000Z'}),
    ];
    const snapshot = notes.map((note) => ({...note}));

    const sorted = sortTutorNotes(notes);

    assert.deepEqual(sorted.map((note) => note.id), [
      'pinned',
      'updated',
      'c_newer',
      'a_tie',
      'b_tie',
      'created',
    ]);
    assert.deepEqual(notes, snapshot);
  });

  it('filters by type and searches all terms without case or accent sensitivity', () => {
    const notes: TutorSavedNote[] = [
      makeNote(1, {
        id: 'education',
        title: 'Ahorro para Educación',
        body: 'Fondo mensual para estudios',
        kind: 'note',
        pinned: true,
      }),
      makeNote(2, {
        id: 'cafe',
        title: 'Gastos del Café',
        body: 'Transporte y comidas',
        kind: 'plan',
      }),
      makeNote(3, {
        id: 'simple',
        title: 'Nota simple',
        body: 'Detalle de ahorro',
        kind: 'note',
      }),
    ];
    const snapshot = notes.map((note) => ({...note}));

    assert.deepEqual(
      filterTutorNotes(notes, 'ahorro educacion', 'all').map((note) => note.id),
      ['education'],
    );
    assert.deepEqual(
      filterTutorNotes(notes, 'CAFE transporte', 'all').map((note) => note.id),
      ['cafe'],
    );
    assert.deepEqual(filterTutorNotes(notes, 'ahorro cafe', 'all'), []);
    assert.deepEqual(
      filterTutorNotes(notes, '', 'pinned').map((note) => note.id),
      ['education'],
    );
    assert.deepEqual(
      filterTutorNotes(notes, '', 'note').map((note) => note.id),
      ['education', 'simple'],
    );
    assert.deepEqual(
      filterTutorNotes(notes, '', 'plan').map((note) => note.id),
      ['cafe'],
    );
    assert.deepEqual(notes, snapshot);
  });

  it('merges notes with primary priority, deduplicates ids, and applies the limit', () => {
    const primary: TutorSavedNote[] = [
      makeNote(1, {id: 'shared', title: 'Vault version', updatedAtIso: '2026-03-01T00:00:00.000Z'}),
      makeNote(2, {id: 'vault_only', createdAtIso: '2026-02-02T00:00:00.000Z'}),
    ];
    const secondary = [
      makeNote(3, {id: 'shared', title: 'Legacy version', createdAtIso: '2025-01-01T00:00:00.000Z'}),
      makeNote(4, {id: 'legacy_only', createdAtIso: '2026-02-03T00:00:00.000Z'}),
      {id: 'bad id', title: 'Invalid', body: 'Invalid', kind: 'note', createdAtIso: '2026-01-01T00:00:00.000Z'},
    ] as unknown as TutorSavedNote[];
    const primarySnapshot = primary.map((note) => ({...note}));
    const secondarySnapshot = [...secondary];

    const merged = mergeTutorNotes(primary, secondary);

    assert.equal(merged.length, 3);
    assert.equal(merged.find((note) => note.id === 'shared')?.title, 'Vault version');
    assert.deepEqual(merged.map((note) => note.id), ['shared', 'legacy_only', 'vault_only']);
    assert.equal(mergeTutorNotes(primary, secondary, 2).length, 2);
    assert.deepEqual(primary, primarySnapshot);
    assert.deepEqual(secondary, secondarySnapshot);
  });

  it('never exceeds the vault limit when migrating legacy notes', () => {
    const fullVault = Array.from({length: MAX_TUTOR_VAULT_NOTES}, (_, index) =>
      makeNote(index, {
        id: `vault_${index}`,
        createdAtIso: '2026-01-01T00:00:00.000Z',
      }),
    );
    const legacy = [
      makeNote(1, {id: 'vault_10', createdAtIso: '2027-01-01T00:00:00.000Z'}),
      makeNote(2, {id: 'legacy_new', createdAtIso: '2027-01-02T00:00:00.000Z'}),
    ];

    const fullPlan = planTutorNotesMigration(fullVault, legacy);
    assert.equal(fullPlan.toInsert.length, 0);
    assert.equal(fullPlan.notes.length, MAX_TUTOR_VAULT_NOTES);
    assert.deepEqual(
      fullPlan.notes.map((note) => note.id),
      sortTutorNotes(fullVault).map((note) => note.id),
    );

    const partialVault = fullVault.slice(0, MAX_TUTOR_VAULT_NOTES - 2);
    const partialLegacy = Array.from({length: 5}, (_, index) =>
      makeNote(100 + index, {
        id: `legacy_${index}`,
        createdAtIso: new Date(Date.UTC(2027, 0, 1 + index)).toISOString(),
      }),
    );
    const partialPlan = planTutorNotesMigration(partialVault, partialLegacy);
    assert.equal(partialPlan.toInsert.length, 2);
    assert.equal(partialPlan.notes.length, MAX_TUTOR_VAULT_NOTES);
    assert.deepEqual(
      partialPlan.toInsert.map((note) => note.id),
      ['legacy_4', 'legacy_3'],
    );
    const resultIds = new Set(partialPlan.notes.map((note) => note.id));
    assert.equal(resultIds.size, MAX_TUTOR_VAULT_NOTES);
    for (const note of partialVault) assert.ok(resultIds.has(note.id));
  });

  it('exports deterministic bilingual Markdown without long dashes', () => {
    const notes: TutorSavedNote[] = [
      makeNote(1, {
        id: 'budget',
        title: 'Presupuesto mensual',
        body: 'Revisar gastos fijos',
        kind: 'note',
        createdAtIso: '2026-03-05T10:00:00.000Z',
        pinned: true,
      }),
      makeNote(2, {
        id: 'plan',
        title: 'Plan de ahorro',
        body: 'Separar 10% al mes',
        kind: 'plan',
        createdAtIso: '2026-03-04T09:00:00.000Z',
      }),
    ];

    const spanish = exportTutorNotesMarkdown(notes, 'es');
    const english = exportTutorNotesMarkdown(notes, 'en');

    assert.equal(spanish, exportTutorNotesMarkdown(notes, 'es'));
    assert.equal(english, exportTutorNotesMarkdown(notes, 'en'));
    assert.match(spanish, /# Notas del Tutor/);
    assert.match(spanish, /\bNota\b/);
    assert.match(spanish, /\bPlan\b/);
    assert.match(spanish, /\bFijada\b/);
    assert.match(spanish, /2026-03-05/);
    assert.match(spanish, /Presupuesto mensual/);
    assert.match(spanish, /Revisar gastos fijos/);
    assert.match(english, /# Tutor notes/);
    assert.match(english, /\bNote\b/);
    assert.match(english, /\bPinned\b/);
    assert.match(english, /2026-03-05/);
    assert.doesNotMatch(spanish, /[\u2013\u2014]/);
    assert.doesNotMatch(english, /[\u2013\u2014]/);
  });

  it('stays safe when IndexedDB is unavailable', async () => {
    Object.defineProperty(globalThis, 'indexedDB', {configurable: true, value: undefined});

    assert.equal(TUTOR_NOTES_DB_NAME, 'finmentor_notes_v1');
    assert.equal(MAX_TUTOR_VAULT_NOTES, 1000);
    assert.equal(isTutorNotesVaultAvailable(), false);
    assert.deepEqual(await listTutorNotes(), []);
    await assert.doesNotReject(clearAllTutorNotes());

    const legacy = [makeNote(1), makeNote(2)];
    const migrated = await migrateLegacyTutorNotes(legacy);
    assert.equal(migrated.usedVault, false);
    assert.equal(migrated.migrated, false);
    assert.deepEqual(migrated.notes.map((note) => note.id), ['note_2', 'note_1']);

    const invalid = {...makeNote(1), id: 'bad id'};
    assert.deepEqual(await putTutorNote(invalid), {error: 'invalid'});
  });
});
