import { useCallback } from 'react';
import { PREFERENCES } from '../state/preferences';
import { usePreference } from './usePreference';

/** Note editor preferences. See src/state/preferences.ts for how they are saved. */
export function useEditorPreferences() {
  const [verseTagPlacement, setVerseTagPlacement] = usePreference(PREFERENCES.verseTagPlacement);
  const [autoScrollOnLink, setAutoScrollOnLink] = usePreference(PREFERENCES.autoScrollOnLink);
  const [autoScrollPromptSeen, setPromptSeen] = usePreference(PREFERENCES.autoScrollPromptSeen);
  const [labelMovedSections, setLabelMovedSections] = usePreference(PREFERENCES.labelMovedSections);
  const [scrollOnFormat, setScrollOnFormat] = usePreference(PREFERENCES.scrollOnFormat);
  const [showToBibleButton, setShowToBibleButton] = usePreference(PREFERENCES.showToBibleButton);

  const markAutoScrollPromptSeen = useCallback(() => setPromptSeen(true), [setPromptSeen]);

  return {
    verseTagPlacement,
    setVerseTagPlacement,
    autoScrollOnLink,
    setAutoScrollOnLink,
    autoScrollPromptSeen,
    markAutoScrollPromptSeen,
    labelMovedSections,
    setLabelMovedSections,
    scrollOnFormat,
    setScrollOnFormat,
    showToBibleButton,
    setShowToBibleButton,
  };
}
