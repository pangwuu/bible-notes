import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import Markdown from 'react-native-markdown-display';
import { colors, getNoteMarkdownStyles, radius, spacing } from '../../src/constants/theme';
import FontSizeControls from '../../src/components/FontSizeControls';
import { VerseText } from '../../src/components/bibleReader/VerseText';
import { createNoteListItemRule } from '../../src/components/noteMarkdownRules';
import {
  SegmentedSetting,
  SettingRow,
  SettingsCard,
  SettingsPage,
  ToggleSetting,
} from '../../src/components/settings/SettingsUI';
import { usePreference } from '../../src/hooks/usePreference';
import { useReaderFontSize } from '../../src/hooks/useReaderFontSize';
import { useScriptureDisplay } from '../../src/hooks/useScriptureDisplay';
import { useNoteProse } from '../../src/hooks/useTextSettings';
import { NOTE_TEXT_SIZE, PREFERENCES, VerseLayout } from '../../src/state/preferences';

const VERSE_LAYOUT_HELP: Record<VerseLayout, string> = {
  paragraphs: 'Verses flow together in paragraphs, poetry included.',
  'verse-per-line': 'Every verse starts on its own line, which makes single verses easy to find.',
};

const SAMPLE_VERSES = [
  {
    verseNumber: 16,
    text: 'For God so loved the world, that he gave his only Son, that whoever believes in him should not perish but have eternal life.',
  },
  {
    verseNumber: 17,
    text: 'For God did not send his Son into the world to condemn the world, but in order that the world might be saved through him.',
  },
];

const SAMPLE_NOTE = '**God gives freely**, not grudgingly.\n\n- His love comes *first*\n- It is for the whole world';

export default function ReadingSettingsScreen() {
  const [font, setFont] = usePreference(PREFERENCES.readingFont);
  const [lineSpacing, setLineSpacing] = usePreference(PREFERENCES.lineSpacing);
  const [noteTextSize, setNoteTextSize] = usePreference(PREFERENCES.noteTextSize);
  const [showVerseNumbers, setShowVerseNumbers] = usePreference(PREFERENCES.showVerseNumbers);
  const [verseLayout, setVerseLayout] = usePreference(PREFERENCES.verseLayout);
  const { readerFontSize, setReaderFontSize } = useReaderFontSize();
  const display = useScriptureDisplay();
  const prose = useNoteProse();

  return (
    <SettingsPage>
      <SettingsCard title="Bible and notes">
        <SegmentedSetting
          title="Font"
          value={font}
          onChange={setFont}
          options={[
            { value: 'serif', label: 'Serif' },
            { value: 'sans', label: 'Sans serif' },
          ]}
        />
        <SegmentedSetting
          title="Line spacing"
          value={lineSpacing}
          onChange={setLineSpacing}
          options={[
            { value: 'compact', label: 'Compact' },
            { value: 'normal', label: 'Normal' },
            { value: 'relaxed', label: 'Relaxed' },
          ]}
        />
      </SettingsCard>

      <SettingsCard title="Bible text">
        <View>
          <SettingRow title="Text size" description="The reader's text size button changes this too.">
            <FontSizeControls value={readerFontSize} onSizeChange={setReaderFontSize} />
          </SettingRow>
          <View style={styles.preview} testID="bible-text-preview">
            <Text style={styles.previewLabel}>Preview of John 3:16–17</Text>
            <VerseText verses={SAMPLE_VERSES} display={display} />
          </View>
        </View>
        <ToggleSetting
          title="Show verse numbers"
          description="Small numbers at the start of each verse."
          value={showVerseNumbers}
          onChange={setShowVerseNumbers}
        />
        <SegmentedSetting
          title="Verse layout"
          description={VERSE_LAYOUT_HELP[verseLayout]}
          value={verseLayout}
          onChange={setVerseLayout}
          options={[
            { value: 'paragraphs', label: 'Paragraphs' },
            { value: 'verse-per-line', label: 'Verse per line' },
          ]}
        />
      </SettingsCard>

      <SettingsCard title="Note text">
        <View>
          <SettingRow title="Text size" description="For writing and reading your notes.">
            <FontSizeControls
              value={noteTextSize}
              onSizeChange={setNoteTextSize}
              range={NOTE_TEXT_SIZE}
              subject="note"
            />
          </SettingRow>
          <View style={styles.preview} testID="note-text-preview">
            <Text style={styles.previewLabel}>Preview</Text>
            <Markdown
              style={getNoteMarkdownStyles(colors.accent.keyIdea, prose)}
              rules={{ list_item: createNoteListItemRule(prose) }}
            >
              {SAMPLE_NOTE}
            </Markdown>
          </View>
        </View>
      </SettingsCard>
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  preview: {
    backgroundColor: colors.bgBase,
    borderRadius: radius.control,
    padding: spacing.md,
    marginTop: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderHairline,
  },
  previewLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
});
