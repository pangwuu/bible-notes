import React from 'react';
import { View, StyleSheet } from 'react-native';
import { colors } from '../constants/theme';
import { CompositionSegment } from '../utils/noteComposition';

export interface NoteCompositionSpineProps {
  segments: CompositionSegment[];
  width?: number;
}

/**
 * Renders a proportional multi-section color spine along the left edge of a note card.
 */
export const NoteCompositionSpine: React.FC<NoteCompositionSpineProps> = ({
  segments,
  width = 3,
}) => {
  if (segments.length === 0) return null;

  return (
    <View
      testID="note-composition-spine"
      style={[
        styles.spine,
        { width },
        segments.length > 1 && styles.multiSegment,
      ]}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      {segments.map((seg) => (
        <View
          key={seg.id}
          testID={`spine-segment-${seg.id}`}
          style={{ flex: seg.ratio, backgroundColor: seg.color }}
        />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  spine: {
    alignSelf: 'stretch',
    flexDirection: 'column',
    backgroundColor: colors.bg.surface,
  },
  multiSegment: {
    gap: 1.5,
  },
});

export default NoteCompositionSpine;
