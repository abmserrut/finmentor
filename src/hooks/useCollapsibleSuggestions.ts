import {useCallback, useEffect, useRef, useState} from 'react';

interface UseCollapsibleSuggestionsOptions {
  hasConversation: boolean;
}

export function useCollapsibleSuggestions({
  hasConversation,
}: UseCollapsibleSuggestionsOptions) {
  const [suggestionsOpen, setSuggestionsOpen] = useState(!hasConversation);
  const previousHasConversationRef = useRef(hasConversation);

  useEffect(() => {
    if (previousHasConversationRef.current !== hasConversation) {
      previousHasConversationRef.current = hasConversation;
      setSuggestionsOpen(!hasConversation);
    }
  }, [hasConversation]);

  const collapseSuggestions = useCallback(() => setSuggestionsOpen(false), []);
  const expandSuggestions = useCallback(() => setSuggestionsOpen(true), []);
  const toggleSuggestions = useCallback(() => setSuggestionsOpen((current) => !current), []);

  return {
    suggestionsOpen,
    showSuggestionsToggle: !suggestionsOpen || hasConversation,
    collapseSuggestions,
    expandSuggestions,
    toggleSuggestions,
  };
}
