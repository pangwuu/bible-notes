import React from 'react';
import { Text, StyleSheet, Platform } from 'react-native';
import { VerseSegment } from '../../services/bibleService';
import { LinkedSectionInfo } from '../../utils/verseLinkUtils';
import { colors, typography } from '../../constants/theme';
import { DEFAULT_SCRIPTURE_TYPEFACE, ScriptureTypeface } from '../../hooks/useTextSettings';

interface VerseItemProps {
  verse: VerseSegment;
  isSelected: boolean;
  isTargetHighlighted: boolean;
  linkedSection?: LinkedSectionInfo | null;
  showVerseNumbers: boolean;
  fontSize: number;
  typeface?: ScriptureTypeface;
  onToggle: (verseNumber: number) => void;
  onLayout?: (e: any) => void;
  renderHeading?: boolean;
}

/**
 * react-native-web turns accessibilityRole="button" into a real <button>, which is
 * inline-block: every verse became its own box and the passage lost its paragraphs.
 * Web keeps the verse an inline <span>; native keeps the button role for screen readers.
 */
function verseA11yProps(isSelected: boolean) {
  if (Platform.OS === 'web') return {};
  return {
    accessibilityRole: 'button' as const,
    accessibilityState: { selected: isSelected },
    accessibilityHint: 'Selects this verse to link, share or find related passages',
  };
}

const VerseItemComponent: React.FC<VerseItemProps> = ({
  verse,
  isSelected,
  isTargetHighlighted,
  linkedSection,
  showVerseNumbers,
  fontSize,
  typeface = DEFAULT_SCRIPTURE_TYPEFACE,
  onToggle,
  onLayout,
  renderHeading = true,
}) => {
  return (
    <Text
      onLayout={onLayout}
      onPress={() => onToggle(verse.verseNumber)}
      {...verseA11yProps(isSelected)}
      style={[
        styles.verseTextUnit,
        isSelected && styles.verseSelected,
        isTargetHighlighted && styles.verseTargetHighlighted,
      ]}
    >
      {renderHeading && verse.heading ? (
        <Text
          style={[
            styles.verseHeading,
            {
              fontSize: fontSize + 1,
              fontFamily: typeface.fontFamily,
              lineHeight: Math.round((fontSize + 1) * 1.4),
            },
          ]}
        >
          {'\n'}{verse.heading}{'\n'}
        </Text>
      ) : null}
      {showVerseNumbers && (
        <Text
          style={[
            styles.verseNumberText,
            { fontSize: Math.max(11, Math.round(fontSize * 0.65)) },
            linkedSection
              ? { color: linkedSection.sectionColor || colors.accent.keyIdea, fontWeight: '700' }
              : null,
          ]}
        >
          {verse.verseNumber}
          {linkedSection ? '*' : ''}{' '}
        </Text>
      )}
      <Text
        style={[
          styles.verseContentText,
          {
            fontSize,
            fontFamily: typeface.fontFamily,
            lineHeight: Math.round(fontSize * typeface.lineSpacing),
          },
        ]}
      >
        {verse.text}{' '}
      </Text>
    </Text>
  );
};

const styles = StyleSheet.create({
  verseTextUnit: {
    borderRadius: 3,
  },
  verseSelected: {
    backgroundColor: 'rgba(227, 165, 61, 0.22)',
    textDecorationLine: 'underline',
    textDecorationColor: colors.accent.keyIdea,
  },
  // "Where you landed" uses a neutral parchment wash so it reads differently from the
  // amber, underlined "what you selected" state.
  verseTargetHighlighted: {
    backgroundColor: 'rgba(237, 231, 221, 0.16)',
  },
  verseHeading: {
    fontFamily: typography.body.fontFamily,
    fontWeight: '700',
    color: colors.text.primary,
  },
  verseNumberText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.accent.keyIdea,
  },
  verseContentText: {
    fontFamily: typography.body.fontFamily,
    color: colors.text.primary,
  },
});

export const VerseItem = React.memo(VerseItemComponent);
