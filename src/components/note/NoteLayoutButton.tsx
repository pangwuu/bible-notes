import React from 'react';
import { useStudySplit } from '../../hooks/useStudySplit';
import SplitLayoutButton from '../SplitLayoutButton';

/** Switches every note on this device between the Bible beside it and above it. */
export default function NoteLayoutButton() {
  const { canSplit, isSplit, toggleLayout } = useStudySplit();
  if (!canSplit) return null;
  return (
    <SplitLayoutButton
      isSplit={isSplit}
      label={isSplit ? 'Stack Bible above note' : 'Show Bible beside note'}
      onPress={toggleLayout}
    />
  );
}
