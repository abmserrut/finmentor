import {useCallback, useMemo, useRef, useState} from 'react';
import type {AppState, MentorMode, WorkspaceTab} from '../types/finance';
import {buildAnonymizedSummary, getDefaultBudgetPeriod} from '../services/financeService';
import {askFinMentor, type TutorHistoryTurn} from '../services/mentorService';
import type {TutorExchange} from '../services/tutorSessionService';

const MAX_HISTORY_EXCHANGES = 5;

interface UseTutorConversationOptions {
  state: AppState;
  activeTab: WorkspaceTab;
  activeMode: MentorMode;
  exchanges: TutorExchange[];
  onAddExchange: (exchange: TutorExchange) => void;
  onSetActiveMode: (mode: MentorMode) => void;
  onClearHistory?: () => void;
}

function makeExchangeId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `exchange_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function buildConversationHistory(exchanges: TutorExchange[]): TutorHistoryTurn[] {
  const chronological = [...exchanges].reverse().slice(-MAX_HISTORY_EXCHANGES);
  const turns: TutorHistoryTurn[] = [];
  for (const exchange of chronological) {
    const question = exchange.question.trim();
    const answer = exchange.response.answer.trim();
    if (question) turns.push({role: 'user', content: question});
    if (answer) turns.push({role: 'assistant', content: answer});
  }
  return turns;
}

export function useTutorConversation({
  state,
  activeTab,
  activeMode,
  exchanges,
  onAddExchange,
  onSetActiveMode,
  onClearHistory,
}: UseTutorConversationOptions) {
  const [question, setQuestion] = useState('');
  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null);
  const [requestError, setRequestError] = useState('');
  const inFlightRef = useRef(false);
  const generationRef = useRef(0);

  const loading = pendingQuestion !== null;
  const hasMessages = exchanges.length > 0 || pendingQuestion !== null;
  const chronologicalExchanges = useMemo(() => [...exchanges].reverse(), [exchanges]);

  const runPrompt = useCallback(
    async (promptText: string, chosenMode: MentorMode = activeMode) => {
      const trimmed = promptText.trim();
      if (!trimmed || inFlightRef.current) return;

      inFlightRef.current = true;
      const generation = generationRef.current;
      const history = buildConversationHistory(exchanges);
      const {profile, transactions, debts, subscriptions} = state;
      const lang = profile.language;

      setQuestion('');
      setRequestError('');
      setPendingQuestion(trimmed);
      onSetActiveMode(chosenMode);

      try {
        const activePeriod = getDefaultBudgetPeriod(transactions);
        const anonymizedSummary = buildAnonymizedSummary(
          profile,
          transactions,
          debts,
          subscriptions,
          activePeriod,
        );
        const response = await askFinMentor(
          {
            mode: chosenMode,
            region: profile.region,
            profileMode: profile.mode,
            question: trimmed,
            anonymizedSummary,
          },
          profile.privacySettings.aiEnabled,
          lang,
          profile.privacySettings.localOnly,
          history,
        );
        if (generationRef.current !== generation) return;
        onAddExchange({
          id: makeExchangeId(),
          mode: chosenMode,
          question: trimmed,
          response,
          createdAtIso: new Date().toISOString(),
          contextTab: activeTab,
        });
      } catch {
        if (generationRef.current !== generation) return;
        setRequestError(
          lang === 'es'
            ? 'No pudimos completar la respuesta. Inténtalo de nuevo.'
            : 'We could not finish the answer. Please try again.',
        );
      } finally {
        if (generationRef.current === generation) {
          inFlightRef.current = false;
          setPendingQuestion(null);
        }
      }
    },
    [activeMode, activeTab, exchanges, onAddExchange, onSetActiveMode, state],
  );

  const submitQuestion = useCallback(() => {
    void runPrompt(question, activeMode);
  }, [activeMode, question, runPrompt]);

  const startNewChat = useCallback(() => {
    generationRef.current += 1;
    inFlightRef.current = false;
    setPendingQuestion(null);
    setRequestError('');
    setQuestion('');
    onClearHistory?.();
  }, [onClearHistory]);

  return {
    question,
    setQuestion,
    pendingQuestion,
    loading,
    requestError,
    runPrompt,
    submitQuestion,
    startNewChat,
    chronologicalExchanges,
    hasMessages,
  };
}
