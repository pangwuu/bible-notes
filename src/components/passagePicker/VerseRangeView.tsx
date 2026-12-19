import React from 'react';
import { View, Text, Pressable, ScrollView } from 'react-native';
import { styles } from './styles';

interface VerseRangeViewProps {
  mode: 'verses' | 'end-chapter';
  bookName: string;
  startChapter: number;
  endChapter: number;
  startVerse: number | null;
  endVerse: number | null;
  verseAnchor: number | null;
  rangeEdge: 'start' | 'end';
  totalVerses: number;
  totalChapters: number;
  tileSize: number;
  onSelectVerse: (verse: number) => void;
  onSelectEndChapter: (chapter: number) => void;
  onSelectEdge: (edge: 'start' | 'end') => void;
  onEntireChapter?: () => void;
  onClearVerses?: () => void;
  onAnotherChapter?: () => void;
  onStayInChapter?: () => void;
}

export const VerseRangeView: React.FC<VerseRangeViewProps> = ({
  mode,
  bookName,
  startChapter,
  endChapter,
  startVerse,
  endVerse,
  verseAnchor,
  rangeEdge,
  totalVerses,
  totalChapters,
  tileSize,
  onSelectVerse,
  onSelectEndChapter,
  onSelectEdge,
  onEntireChapter,
  onClearVerses,
  onAnotherChapter,
  onStayInChapter,
}) => {
  const sameChapter = startChapter === endChapter;
  const verses = Array.from({ length: totalVerses }, (_, i) => i + 1);
  const chapters = Array.from({ length: totalChapters }, (_, i) => i + 1);

  const instruction = (() => {
    if (mode === 'end-chapter') {
      return sameChapter
        ? `Choose a chapter before ${startChapter} to start earlier, or after it to end later.`
        : `Choose a chapter before ${startChapter} to start earlier, or after it to end later. Tap ${startChapter} to keep only that chapter.`;
    }
    if (!sameChapter) {
      return rangeEdge === 'start'
        ? `Tap the first verse in chapter ${startChapter}.`
        : `Tap the last verse in chapter ${endChapter}.`;
    }
    if (verseAnchor !== null) {
      return 'Tap the last verse. Tap the same verse again for just that one.';
    }
    if (startVerse !== null && endVerse !== null && startVerse !== endVerse) {
      return 'Tap outside the range to extend it, or inside to start a new one from there.';
    }
    if (startVerse !== null) {
      return 'One verse selected. Tap another verse to extend the range.';
    }
    return 'Tap the first verse.';
  })();

  return (
    <View style={styles.stepContainer}>
      <View style={styles.verseActionHeader}>
        {mode === 'verses' &&
          !sameChapter &&
          (['start', 'end'] as const).map((edge) => {
            const isActive = rangeEdge === edge;
            const label =
              edge === 'start'
                ? `From ${startChapter}:${startVerse ?? 1}`
                : `To ${endChapter}:${endVerse ?? 1}`;
            return (
              <Pressable
                key={edge}
                style={[styles.wholeChapterChip, isActive && styles.edgeChipActive]}
                onPress={() => onSelectEdge(edge)}
                accessibilityRole="button"
                accessibilityState={{ selected: isActive }}
                accessibilityLabel={edge === 'start' ? 'Edit start verse' : 'Edit end verse'}
              >
                <Text
                  style={[styles.wholeChapterChipText, isActive && styles.edgeChipTextActive]}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        {mode === 'verses' && onEntireChapter && (
          <Pressable
            style={styles.wholeChapterChip}
            onPress={onEntireChapter}
            accessibilityRole="button"
            accessibilityLabel="Entire chapter"
          >
            <Text style={styles.wholeChapterChipText}>Entire chapter</Text>
          </Pressable>
        )}
        {mode === 'verses' && onAnotherChapter && (
          <Pressable
            style={styles.wholeChapterChip}
            onPress={onAnotherChapter}
            accessibilityRole="button"
            accessibilityLabel="Change chapters"
          >
            <Text style={styles.wholeChapterChipText}>Change chapters</Text>
          </Pressable>
        )}
        {mode === 'verses' && onClearVerses && (
          <Pressable
            style={styles.wholeChapterChip}
            onPress={onClearVerses}
            accessibilityRole="button"
            accessibilityLabel="Clear verses"
          >
            <Text style={styles.wholeChapterChipText}>Clear</Text>
          </Pressable>
        )}
        {mode === 'end-chapter' && onStayInChapter && (
          <Pressable
            style={styles.wholeChapterChip}
            onPress={onStayInChapter}
            accessibilityRole="button"
            accessibilityLabel="This chapter"
          >
            <Text style={styles.wholeChapterChipText}>This chapter</Text>
          </Pressable>
        )}
      </View>

      <Text style={styles.verseHint}>{instruction}</Text>

      <ScrollView
        contentContainerStyle={styles.gridContainer}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {mode === 'end-chapter' ? (
          <View style={styles.chapterGrid}>
            {chapters.map((chapter) => {
              const isSelected = chapter === startChapter || chapter === endChapter;
              return (
                <Pressable
                  key={chapter}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={`${bookName} chapter ${chapter}`}
                  style={[
                    styles.chapterTile,
                    { width: tileSize, height: tileSize },
                    isSelected && styles.chapterTileSelected,
                  ]}
                  onPress={() => onSelectEndChapter(chapter)}
                >
                  <Text
                    style={[
                      styles.chapterTileText,
                      isSelected && styles.chapterTileTextSelected,
                    ]}
                  >
                    {chapter}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : (
          <View style={styles.verseGrid}>
            {verses.map((verse) => {
              const isCross = !sameChapter;
              const editingStart = isCross && rangeEdge === 'start';
              const edgeVerse = editingStart ? startVerse : endVerse;
              const isEndpoint = isCross
                ? edgeVerse !== null && verse === edgeVerse
                : (startVerse !== null && verse === startVerse) ||
                  (endVerse !== null && verse === endVerse);
              const inRange = isCross
                ? edgeVerse !== null && (editingStart ? verse > edgeVerse : verse < edgeVerse)
                : startVerse !== null &&
                  endVerse !== null &&
                  verse > startVerse &&
                  verse < endVerse;

              return (
                <Pressable
                  key={verse}
                  accessibilityRole="button"
                  accessibilityLabel={`Verse ${verse}`}
                  style={[
                    styles.verseTile,
                    { width: tileSize, height: tileSize },
                    inRange && styles.verseTileInRange,
                    isEndpoint && styles.verseTileEndpoint,
                  ]}
                  onPress={() => onSelectVerse(verse)}
                >
                  <Text
                    style={[
                      styles.verseTileText,
                      inRange && styles.verseTileTextInRange,
                      isEndpoint && styles.verseTileTextEndpoint,
                    ]}
                  >
                    {verse}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
};
