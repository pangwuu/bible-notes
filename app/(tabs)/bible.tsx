/**
 * Bible tab — the YouVersion book accordion, then a chapter reader
 * that can step to the next or previous chapter, including across books.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  PanResponder,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { Text, Button } from 'react-native-paper';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing } from '../../src/constants/theme';
import { CANONICAL_BOOKS, CanonicalBook, getChapterVerseCount } from '../../src/constants/bibleData';
import { adjacentChapter } from '../../src/utils/bibleNavigation';
import { createPassageReference, parsePassageReferenceString } from '../../src/utils/passageParser';
import BibleReader from '../../src/components/bibleReader/BibleReader';
import { BookAccordionView } from '../../src/components/passagePicker/BookAccordionView';
import {
  bookMatchesQuery,
  computeSquareTileSize,
} from '../../src/components/passagePicker/passagePickerUtils';
import { useAuth } from '../../src/context/AuthContext';
import { useReaderFontSize } from '../../src/hooks/useReaderFontSize';
import { PREFERENCES, setPreference } from '../../src/state/preferences';
import { BibleTranslation } from '../../src/types/user';
import { getTemplateById } from '../../src/constants/templates';

function translationFromProfile(profile: ReturnType<typeof useAuth>['profile']): BibleTranslation {
  const candidates = [
    profile?.settings?.preferred_translation,
    profile?.preferred_translation,
  ];
  for (const value of candidates) {
    if (typeof value === 'string' && value.length > 0) return value;
  }
  return 'ESV';
}

function versionIdFromProfile(profile: ReturnType<typeof useAuth>['profile']): number | undefined {
  const candidates = [profile?.preferred_version_id, profile?.settings?.preferred_version_id];
  for (const value of candidates) {
    if (typeof value === 'number' && Number.isFinite(value)) return value;
  }
  return undefined;
}

export default function BibleBrowseScreen() {
  const router = useRouter();
  const launchParams = useRef(useLocalSearchParams<{ book?: string; chapter?: string }>()).current;
  const { profile } = useAuth();
  const { readerFontSize, setReaderFontSize } = useReaderFontSize();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();

  const [reading, setReading] = useState(false);
  const [bookName, setBookName] = useState<string | null>(null);
  const [chapter, setChapter] = useState<number | null>(null);
  const [expandedBook, setExpandedBook] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const scrollRef = useRef<ScrollView>(null);
  const chapterNavRef = useRef<View>(null);
  const [chapterNavTop, setChapterNavTop] = useState<number | null>(null);
  const [dockedBarHeight, setDockedBarHeight] = useState(0);

  const noteTemplate = useMemo(
    () =>
      getTemplateById(
        profile?.settings?.default_template_id || profile?.default_template_id,
        profile?.custom_templates || []
      ),
    [profile?.settings?.default_template_id, profile?.default_template_id, profile?.custom_templates]
  );
  const sectionOptions = useMemo(
    () =>
      noteTemplate.sections.map((section) => ({
        id: section.id,
        title: section.title,
        icon: section.icon,
        color: section.color,
      })),
    [noteTemplate]
  );

  const tileSize = useMemo(() => computeSquareTileSize(windowWidth), [windowWidth]);

  const books = useMemo(() => {
    const rawQuery = searchQuery.trim().toLowerCase();
    const bookQuery = rawQuery.replace(/\s+\d+.*$/, '').trim();
    const query = bookQuery.length > 0 ? bookQuery : rawQuery;
    if (!query) return CANONICAL_BOOKS;
    return CANONICAL_BOOKS.filter((book) => bookMatchesQuery(book, query));
  }, [searchQuery]);

  const passage = useMemo(() => {
    if (!bookName || !chapter) return null;
    const endVerse = getChapterVerseCount(bookName, chapter) || 1;
    return createPassageReference([
      {
        book: bookName,
        startChapter: chapter,
        startVerse: 1,
        endChapter: chapter,
        endVerse,
      },
    ]);
  }, [bookName, chapter]);

  const previous = useMemo(
    () => (bookName && chapter ? adjacentChapter(bookName, chapter, 'previous') : null),
    [bookName, chapter]
  );
  const next = useMemo(
    () => (bookName && chapter ? adjacentChapter(bookName, chapter, 'next') : null),
    [bookName, chapter]
  );

  const openChapter = useCallback((book: string, nextChapter: number, options?: { fromHistory?: boolean; replaceHistory?: boolean }) => {
    setBookName(book);
    setChapter(nextChapter);
    setExpandedBook(book);
    setReading(true);
    setPreference(PREFERENCES.lastChapter, { book, chapter: nextChapter });

    if (
      Platform.OS === 'web' &&
      typeof window !== 'undefined' &&
      typeof window.location?.href === 'string' &&
      typeof window.history?.pushState === 'function' &&
      !options?.fromHistory
    ) {
      const url = new URL(window.location.href);
      url.searchParams.set('book', book);
      url.searchParams.set('chapter', String(nextChapter));
      const state = { bibleReading: true, book, chapter: nextChapter };
      if (options?.replaceHistory) {
        window.history.replaceState(state, '', url.toString());
      } else {
        window.history.pushState(state, '', url.toString());
      }
    }
  }, []);

  const moveChapter = useCallback((direction: 'previous' | 'next') => {
    if (!bookName || !chapter) return;
    const stop = adjacentChapter(bookName, chapter, direction);
    if (!stop) return;
    openChapter(stop.book, stop.chapter);
  }, [bookName, chapter, openChapter]);

  const openFromParams = useCallback((qBook?: string | null, qChapter?: string | null) => {
    const match = CANONICAL_BOOKS.find((b) => b.name.toLowerCase() === qBook?.toLowerCase());
    const number = Number(qChapter);
    if (!match || !Number.isInteger(number) || number < 1 || number > match.chapters) return false;
    openChapter(match.name, number, { fromHistory: true });
    return true;
  }, [openChapter]);

  // Open the chapter in the route, whether it came from the address bar or from opening
  // the app on the last chapter read.
  useEffect(() => {
    openFromParams(launchParams.book, launchParams.chapter);
  }, [openFromParams, launchParams]);

  // Follow the browser's Back and Forward buttons on web.
  useEffect(() => {
    if (
      Platform.OS !== 'web' ||
      typeof window === 'undefined' ||
      typeof window.location?.search !== 'string' ||
      typeof window.addEventListener !== 'function'
    ) {
      return;
    }
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      if (!openFromParams(params.get('book'), params.get('chapter'))) setReading(false);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [openFromParams]);

  // Keep document.title in sync on web when drilling into a chapter
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    if (reading && bookName && chapter) {
      document.title = `${bookName} ${chapter} | Bible Notes`;
    } else {
      document.title = 'Bible | Bible Notes';
    }
  }, [reading, bookName, chapter]);

  const moveRef = useRef(moveChapter);
  moveRef.current = moveChapter;

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, gesture) =>
        Math.abs(gesture.dx) > 28 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.5,
      onPanResponderRelease: (_, gesture) => {
        if (gesture.dx <= -48) moveRef.current('next');
        else if (gesture.dx >= 48) moveRef.current('previous');
      },
    })
  ).current;

  useEffect(() => {
    if (!reading) return;
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [reading, bookName, chapter]);

  const handleToggleBook = useCallback((book: CanonicalBook) => {
    if (book.chapters === 1) {
      openChapter(book.name, 1);
      return;
    }
    setExpandedBook((current) => (current === book.name ? null : book.name));
  }, [openChapter]);

  const handleSubmitSearch = useCallback(() => {
    const segments = parsePassageReferenceString(searchQuery);
    const first = segments[0];
    if (!first?.book || !first.startChapter) return;
    openChapter(first.book, first.startChapter);
  }, [openChapter, searchQuery]);

  const handleNoteThis = () => {
    if (!bookName || !chapter) return;
    router.push({
      pathname: '/note/edit',
      params: {
        book: bookName,
        chapter: String(chapter),
        verseStart: '1',
        verseEnd: String(getChapterVerseCount(bookName, chapter) || 1),
      },
    });
  };

  const handleAttachToSection = useCallback(
    (verses: number[], sectionId: string, context?: { book?: string; chapter?: number }) => {
      const book = context?.book || bookName;
      const noteChapter = context?.chapter || chapter;
      if (!book || !noteChapter || verses.length === 0) return;
      const sorted = [...verses].sort((a, b) => a - b);
      router.push({
        pathname: '/note/edit',
        params: {
          book,
          chapter: String(noteChapter),
          verseStart: '1',
          verseEnd: String(getChapterVerseCount(book, noteChapter) || sorted[sorted.length - 1]),
          templateId: noteTemplate.id,
          attachSection: sectionId,
          attachVerses: sorted.join(','),
        },
      });
    },
    [bookName, chapter, noteTemplate.id, router]
  );

  const measureChapterNav = useCallback(() => {
    chapterNavRef.current?.measureInWindow((_x, y) => {
      if (Number.isFinite(y)) setChapterNavTop(y);
    });
  }, []);

  const dockedBottomOffset =
    chapterNavTop !== null ? Math.max(0, windowHeight - chapterNavTop) + spacing.sm : undefined;

  const returnToPicker = () => {
    setExpandedBook(bookName);
    setReading(false);
    if (
      Platform.OS === 'web' &&
      typeof window !== 'undefined' &&
      typeof window.location?.href === 'string' &&
      typeof window.history?.replaceState === 'function'
    ) {
      const params = new URLSearchParams(window.location.search);
      if (params.has('book') || params.has('chapter')) {
        if (window.history.state?.bibleReading) {
          window.history.back();
        } else {
          const url = new URL(window.location.href);
          url.searchParams.delete('book');
          url.searchParams.delete('chapter');
          window.history.replaceState({}, '', url.toString());
        }
      }
    }
  };

  const referenceLabel = bookName && chapter ? `${bookName} ${chapter}` : '';

  return (
    <View style={styles.screen}>
      {!reading ? (
        <View style={styles.pickerPane}>
          <View style={styles.intro}>
            <Text style={styles.heading}>Read the Bible</Text>
            <Text style={styles.subheading}>
              Choose a passage, then capture your thoughts when something stands out.
            </Text>
          </View>
          <BookAccordionView
            books={books}
            expandedBook={expandedBook}
            highlightedChapter={bookName === expandedBook ? chapter : null}
            searchQuery={searchQuery}
            suggestionLabel={null}
            tileSize={tileSize}
            onSearchChange={setSearchQuery}
            onClearSearch={() => setSearchQuery('')}
            onSubmitSearch={handleSubmitSearch}
            onToggleBook={handleToggleBook}
            onSelectChapter={(nextChapter) => {
              if (!expandedBook) return;
              openChapter(expandedBook, nextChapter);
            }}
          />
        </View>
      ) : (
        <View
          style={styles.readPane}
          {...(Platform.OS !== 'web' ? panResponder.panHandlers : {})}
        >
          <View style={styles.readHeader}>
            <Pressable
              style={styles.backRow}
              onPress={returnToPicker}
              accessibilityRole="button"
              accessibilityLabel={`Back to books, ${referenceLabel}`}
            >
              <Ionicons name="chevron-back" size={18} color={colors.accentKeyIdea} />
              <Text style={styles.backText}>{referenceLabel}</Text>
            </Pressable>
            <Button
              mode="contained"
              buttonColor={colors.accentKeyIdea}
              textColor={colors.bgBase}
              compact
              onPress={handleNoteThis}
              accessibilityLabel="Note this passage"
              icon="pencil"
            >
              Note this
            </Button>
          </View>
          {passage ? (
            <ScrollView
              ref={scrollRef}
              style={styles.readerScroll}
              contentContainerStyle={[
                styles.readerContainer,
                dockedBarHeight > 0 && { paddingBottom: spacing.lg + dockedBarHeight },
              ]}
            >
              <BibleReader
                passage={passage}
                fontSize={readerFontSize}
                onFontSizeChange={setReaderFontSize}
                preferredTranslation={translationFromProfile(profile)}
                preferredVersionId={versionIdFromProfile(profile)}
                initiallyCollapsed={false}
                onOpenVersionGuide={() => router.push('/bible-versions')}
                sectionOptions={sectionOptions}
                onAttachToSection={handleAttachToSection}
                actionBarPlacement="docked"
                dockedActionBarBottomOffset={dockedBottomOffset}
                onDockedActionBarHeightChange={setDockedBarHeight}
              />
            </ScrollView>
          ) : null}
          <View ref={chapterNavRef} style={styles.chapterNav} onLayout={measureChapterNav}>
            <Pressable
              style={styles.chapterNavButton}
              onPress={() => moveChapter('previous')}
              disabled={!previous}
              accessibilityRole="button"
              accessibilityState={{ disabled: !previous }}
              accessibilityLabel={
                previous
                  ? `Previous chapter, ${previous.book} ${previous.chapter}`
                  : 'Previous chapter'
              }
            >
              <Ionicons
                name="chevron-back"
                size={18}
                color={previous ? colors.accentKeyIdea : colors.textDisabled}
              />
              <Text
                style={[styles.chapterNavText, !previous && styles.chapterNavTextDisabled]}
                numberOfLines={1}
              >
                {previous ? `${previous.book} ${previous.chapter}` : 'Start'}
              </Text>
            </Pressable>
            <Pressable
              style={[styles.chapterNavButton, styles.chapterNavButtonNext]}
              onPress={() => moveChapter('next')}
              disabled={!next}
              accessibilityRole="button"
              accessibilityState={{ disabled: !next }}
              accessibilityLabel={
                next ? `Next chapter, ${next.book} ${next.chapter}` : 'Next chapter'
              }
            >
              <Text
                style={[styles.chapterNavText, styles.chapterNavTextNext, !next && styles.chapterNavTextDisabled]}
                numberOfLines={1}
              >
                {next ? `${next.book} ${next.chapter}` : 'End'}
              </Text>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={next ? colors.accentKeyIdea : colors.textDisabled}
              />
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bgBase,
  },
  pickerPane: {
    flex: 1,
  },
  intro: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
  },
  heading: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  subheading: {
    fontSize: 13,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
    lineHeight: 18,
  },
  readPane: {
    flex: 1,
  },
  readHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.borderHairline,
    backgroundColor: colors.bgSurface,
  },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flex: 1,
    marginRight: spacing.sm,
  },
  backText: {
    color: colors.accentKeyIdea,
    fontWeight: '600',
    fontSize: 15,
  },
  readerScroll: {
    flex: 1,
  },
  readerContainer: {
    padding: spacing.md,
    paddingBottom: spacing.lg,
  },
  chapterNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.borderHairline,
    backgroundColor: colors.bgSurface,
  },
  chapterNavButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: 44,
  },
  chapterNavButtonNext: {
    justifyContent: 'flex-end',
  },
  chapterNavText: {
    color: colors.accentKeyIdea,
    fontWeight: '600',
    fontSize: 14,
    flexShrink: 1,
  },
  chapterNavTextNext: {
    textAlign: 'right',
  },
  chapterNavTextDisabled: {
    color: colors.textDisabled,
  },
});
