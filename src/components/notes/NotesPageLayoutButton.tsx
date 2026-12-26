import React from 'react';
import { useNotesPageLayout } from '../../hooks/useNotesPageLayout';
import SplitLayoutButton from '../SplitLayoutButton';

/** Switches the Notes tab on this device between two panes and one. */
export default function NotesPageLayoutButton() {
  const { canSwitch, isSplit, toggleLayout } = useNotesPageLayout();
  if (!canSwitch) return null;
  return (
    <SplitLayoutButton
      isSplit={isSplit}
      label={isSplit ? 'Show books and notes separately' : 'Show books beside notes'}
      onPress={toggleLayout}
    />
  );
}
