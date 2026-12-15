import {useCallback, useEffect, useRef, useState} from 'react';
import type {MentorMode} from '../types/finance';
import {
  clearTutorSession,
  createEmptyTutorSession,
  MAX_TUTOR_EXCHANGES,
  MAX_TUTOR_NOTES,
  readTutorSession,
  saveTutorSession,
  type TutorExchange,
  type TutorSavedNote,
} from '../services/tutorSessionService';

export function useTutorSession() {
  const [session, setSession] = useState(readTutorSession);
  const initialSessionRef = useRef(session);
  const didMountRef = useRef(false);
  const skipNextSaveRef = useRef(false);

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
    saveTutorSession(session);
  }, [session]);

  const setActiveMode = useCallback((activeMode: MentorMode) => {
    setSession((current) => ({...current, activeMode}));
  }, []);

  const addExchange = useCallback((exchange: TutorExchange) => {
    setSession((current) => ({
      ...current,
      activeMode: exchange.mode,
      exchanges: [exchange, ...current.exchanges].slice(0, MAX_TUTOR_EXCHANGES),
    }));
  }, []);

  const clearHistory = useCallback(() => {
    setSession((current) => ({...current, exchanges: []}));
  }, []);

  const saveNote = useCallback((note: TutorSavedNote) => {
    setSession((current) => ({
      ...current,
      notes: [note, ...current.notes.filter((item) => item.id !== note.id)].slice(0, MAX_TUTOR_NOTES),
    }));
  }, []);

  const deleteNote = useCallback((id: string) => {
    setSession((current) => ({
      ...current,
      notes: current.notes.filter((note) => note.id !== id),
    }));
  }, []);

  const clearSession = useCallback(() => {
    skipNextSaveRef.current = true;
    clearTutorSession();
    setSession(createEmptyTutorSession());
  }, []);

  return {
    session,
    setActiveMode,
    addExchange,
    clearHistory,
    saveNote,
    deleteNote,
    clearSession,
  };
}
