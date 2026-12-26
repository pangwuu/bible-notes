import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { colors, typography } from '../../constants/theme';
import type { ScriptureDisplay } from '../../hooks/useScriptureDisplay';
import type { VerseSegment } from '../../services/bibleService';
import { verseSeparator } from './ScriptureView';

interface VerseTextProps {
  verses: VerseSegment[];
  display: ScriptureDisplay;
  /** Verses that are only there for context, shown dimmed. */
  isContext?: (verse: VerseSegment) => boolean;
}

/** Read-only Scripture for sheets, following the reader's "Bible display" settings. */
export const VerseText: React.FC<VerseTextProps> = ({ verses, display, isContext }) => {
  const { fontSize, fontFamily, lineSpacing, showVerseNumbers, verseLayout } = display;
  return (
    <Text style={[styles.text, { fontSize, fontFamily, lineHeight: Math.round(fontSize * lineSpacing) }]}>
      {verses.map((verse, index) => {
        const context = isContext?.(verse) ?? false;
        return (
          <Text key={`${index}:${verse.verseNumber}`} style={context ? styles.contextText : null}>
            {index > 0 ? verseSeparator(verse, verseLayout) : ''}
            {showVerseNumbers ? (
              <Text
                style={[
                  styles.number,
                  { fontSize: Math.max(11, Math.round(fontSize * 0.65)) },
                  context ? styles.contextNumber : null,
                ]}
              >
                {verse.verseNumber}{' '}
              </Text>
            ) : null}
            {verse.text.trim()}{' '}
          </Text>
        );
      })}
    </Text>
  );
};

const styles = StyleSheet.create({
  text: {
    fontFamily: typography.body.fontFamily,
    color: colors.text.primary,
  },
  number: {
    fontWeight: '700',
    color: colors.accent.keyIdea,
  },
  contextText: {
    color: colors.text.secondary,
  },
  contextNumber: {
    color: colors.text.disabled,
  },
});
