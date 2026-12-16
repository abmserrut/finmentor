import {useCallback, useEffect, useRef, useState} from 'react';
import type {MentorMode} from '../types/finance';
import {
  clearTutorSession,
  createEmptyTutorSession,
  MAX_TUTOR_EXCHANGES,
  MAX_TUTOR_NOTES,
  readTutorSession,
  sanitizeTutorNote,
  saveTutorSession,
  type TutorExchange,
  type TutorSavedNote,
  type TutorSession,
} from '../services/tutorSessionService';
import {
  clearAllTutorNotes,
  deleteTutorNote,
  MAX_TUTOR_VAULT_NOTES,
  migrateLegacyTutorNotes,
  putTutorNote,
  sortTutorNotes,
} from '../services/tutorNotesVaultService';

type TutorNotesError = 'limit_reached' | 'storage_failed' | null;

function notesEqual(left: TutorSavedNote, right: TutorSavedNote): boolean {
  return (
    left.id === right.id &&
    left.title === right.title &&
    left.body === right.body &&
    left.kind === right.kind &&
    left.createdAtIso === right.createdAtIso &&
    left.updatedAtIso === right.updatedAtIso &&
    left.pinned === right.pinned
  );
}

export function useTutorSession() {
  const [session, setSession] = useState<TutorSession>(readTutorSession);
  const [notesError, setNotesError] = useState<TutorNotesError>(null);
  const initialSessionRef = useRef(session);
  const sessionRef = useRef(session);
  const didMountRef = useRef(false);
  const skipNextSaveRef = useRef(false);
  const usingVaultRef = useRef(false);
  const hydrationCompleteRef = useRef(false);
  const pendingUpsertsRef = useRef<Map<string, TutorSavedNote>>(new Map());
  const pendingDeletesRef = useRef<Set<string>>(new Set());
  const clearedBeforeHydrationRef = useRef(false);
  const clearGenerationRef = useRef(0);
  const lastStoredHistoryRef = useRef<{
    exchanges: TutorExchange[];
    activeMode: MentorMode;
  }>({
    exchanges: session.exchanges,
    activeMode: session.activeMode,
  });

  const applySession = useCallback((updater: (current: TutorSession) => TutorSession) => {
    const next = updater(sessionRef.current);
    sessionRef.current = next;
    setSession(next);
  }, []);

  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    if (session === initialSessionRef.current) return;
    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false;
      return;
    }
    if (usingVaultRef.current) {
      const last = lastStoredHistoryRef.current;
      if (session.exchanges === last.exchanges && session.activeMode === last.activeMode) return;
      saveTutorSession({
        exchanges: session.exchanges,
        activeMode: session.activeMode,
        notes: [],
      });
      lastStoredHistoryRef.current = {
        exchanges: session.exchanges,
        activeMode: session.activeMode,
      };
      return;
    }
    saveTutorSession(session);
    lastStoredHistoryRef.current = {
      exchanges: session.exchanges,
      activeMode: session.activeMode,
    };
  }, [session]);

  const revertNote = useCallback(
    (clean: TutorSavedNote, previous: TutorSavedNote | null) => {
      applySession((current) => {
        const existing = current.notes.find((item) => item.id === clean.id);
        if (!existing || !notesEqual(existing, clean)) return current;
        const without = current.notes.filter((item) => item.id !== clean.id);
        return {
          ...current,
          notes: sortTutorNotes(previous ? [previous, ...without] : without),
        };
      });
    },
    [applySession],
  );

  const persistNoteToVault = useCallback(
    async (
      clean: TutorSavedNote,
      previous: TutorSavedNote | null,
      shouldAbort?: () => boolean,
    ) => {
      try {
        const result = await putTutorNote(clean);
        if (shouldAbort?.()) return;
        if ('error' in result) {
          revertNote(clean, previous);
          setNotesError(result.error === 'limit_reached' ? 'limit_reached' : 'storage_failed');
        }
      } catch {
        if (shouldAbort?.()) return;
        revertNote(clean, previous);
        setNotesError('storage_failed');
      }
    },
    [revertNote],
  );

  useEffect(() => {
    let cancelled = false;
    const legacyNotes = initialSessionRef.current.notes;

    const hydrate = async () => {
      try {
        const result = await migrateLegacyTutorNotes(legacyNotes);
        if (cancelled) return;

        if (!result.usedVault) {
          hydrationCompleteRef.current = true;
          pendingUpsertsRef.current.clear();
          pendingDeletesRef.current.clear();
          clearedBeforeHydrationRef.current = false;
          return;
        }

        if (clearedBeforeHydrationRef.current) {
          try {
            await clearAllTutorNotes();
          } catch {
            if (!cancelled) setNotesError('storage_failed');
          }
          if (cancelled) return;
        }

        const cleared = clearedBeforeHydrationRef.current;
        const pendingUpserts = new Map(pendingUpsertsRef.current);
        const pendingDeletes = new Set(pendingDeletesRef.current);

        usingVaultRef.current = true;
        hydrationCompleteRef.current = true;
        pendingUpsertsRef.current.clear();
        pendingDeletesRef.current.clear();
        clearedBeforeHydrationRef.current = false;

        const baseNotes = cleared
          ? []
          : result.notes.filter((note) => !pendingDeletes.has(note.id));
        const previousById = new Map(baseNotes.map((note) => [note.id, note]));
        const byId = new Map(baseNotes.map((note) => [note.id, note]));
        const acceptedUpserts: TutorSavedNote[] = [];
        let hitLimit = false;
        for (const note of pendingUpserts.values()) {
          if (!byId.has(note.id) && byId.size >= MAX_TUTOR_VAULT_NOTES) {
            hitLimit = true;
            continue;
          }
          byId.set(note.id, note);
          acceptedUpserts.push(note);
        }
        const finalNotes = sortTutorNotes([...byId.values()]).slice(0, MAX_TUTOR_VAULT_NOTES);

        applySession((current) => ({...current, notes: finalNotes}));

        if (hitLimit) setNotesError('limit_reached');

        const hasPendingNoteMutations = pendingUpserts.size > 0 || pendingDeletes.size > 0;
        if (result.migrated || hasPendingNoteMutations) {
          const latest = sessionRef.current;
          saveTutorSession({
            exchanges: latest.exchanges,
            activeMode: latest.activeMode,
            notes: [],
          });
          lastStoredHistoryRef.current = {
            exchanges: latest.exchanges,
            activeMode: latest.activeMode,
          };
        }

        for (const id of pendingDeletes) {
          try {
            await deleteTutorNote(id);
          } catch {
            if (cancelled) return;
            setNotesError('storage_failed');
          }
          if (cancelled) return;
        }
        for (const note of acceptedUpserts) {
          await persistNoteToVault(note, previousById.get(note.id) ?? null, () => cancelled);
          if (cancelled) return;
        }
      } catch {
        if (cancelled) return;
        hydrationCompleteRef.current = true;
        pendingUpsertsRef.current.clear();
        pendingDeletesRef.current.clear();
        clearedBeforeHydrationRef.current = false;
      }
    };

    void hydrate();
    return () => {
      cancelled = true;
    };
  }, [applySession, persistNoteToVault]);

  const setActiveMode = useCallback(
    (activeMode: MentorMode) => {
      applySession((current) => ({...current, activeMode}));
    },
    [applySession],
  );

  const addExchange = useCallback(
    (exchange: TutorExchange) => {
      applySession((current) => ({
        ...current,
        activeMode: exchange.mode,
        exchanges: [exchange, ...current.exchanges].slice(0, MAX_TUTOR_EXCHANGES),
      }));
    },
    [applySession],
  );

  const clearHistory = useCallback(() => {
    applySession((current) => ({...current, exchanges: []}));
  }, [applySession]);

  const saveNote = useCallback(
    (note: TutorSavedNote) => {
      const clean = sanitizeTutorNote(note);
      if (!clean) return;
      setNotesError(null);

      const current = sessionRef.current;
      const previous = current.notes.find((item) => item.id === clean.id) ?? null;
      const vaultMode = usingVaultRef.current;
      if (vaultMode && !previous && current.notes.length >= MAX_TUTOR_VAULT_NOTES) {
        setNotesError('limit_reached');
        return;
      }

      if (!hydrationCompleteRef.current) {
        pendingUpsertsRef.current.set(clean.id, clean);
        pendingDeletesRef.current.delete(clean.id);
      }

      applySession((latest) => {
        const without = latest.notes.filter((item) => item.id !== clean.id);
        const sorted = sortTutorNotes([clean, ...without]);
        return {
          ...latest,
          notes: vaultMode ? sorted : sorted.slice(0, MAX_TUTOR_NOTES),
        };
      });

      if (vaultMode) {
        void persistNoteToVault(clean, previous);
      }
    },
    [applySession, persistNoteToVault],
  );

  const deleteNote = useCallback(
    (id: string) => {
      const previous = sessionRef.current.notes.find((note) => note.id === id) ?? null;
      const generation = clearGenerationRef.current;
      if (!hydrationCompleteRef.current) {
        pendingUpsertsRef.current.delete(id);
        pendingDeletesRef.current.add(id);
      }
      applySession((current) => ({
        ...current,
        notes: current.notes.filter((note) => note.id !== id),
      }));
      if (usingVaultRef.current) {
        void deleteTutorNote(id).catch(() => {
          if (clearGenerationRef.current !== generation) return;
          if (previous) {
            applySession((current) => {
              if (current.notes.some((note) => note.id === id)) return current;
              return {
                ...current,
                notes: sortTutorNotes([previous, ...current.notes]),
              };
            });
          }
          setNotesError('storage_failed');
        });
      }
    },
    [applySession],
  );

  const clearSession = useCallback(() => {
    clearGenerationRef.current += 1;
    if (!hydrationCompleteRef.current) {
      clearedBeforeHydrationRef.current = true;
      pendingUpsertsRef.current.clear();
      pendingDeletesRef.current.clear();
    }
    skipNextSaveRef.current = true;
    clearTutorSession();
    void clearAllTutorNotes().catch(() => {
      setNotesError('storage_failed');
    });
    setNotesError(null);
    const empty = createEmptyTutorSession();
    lastStoredHistoryRef.current = {
      exchanges: empty.exchanges,
      activeMode: empty.activeMode,
    };
    applySession(() => empty);
  }, [applySession]);

  const clearNotesError = useCallback(() => {
    setNotesError(null);
  }, []);

  return {
    session,
    notesError,
    clearNotesError,
    setActiveMode,
    addExchange,
    clearHistory,
    saveNote,
    deleteNote,
    clearSession,
  };
}
