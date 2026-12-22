/**
 * Small-device layout & overflow guard tests (320px and 375px viewports).
 * Ensures long canonical book names (Song of Solomon, 1 Thessalonians, 2 Corinthians, etc.)
 * never overfill spines, horizontal list rows, or drill-down headers.
 */

import React from 'react';
import { StyleSheet } from 'react-native';
import { render } from '@testing-library/react-native';
import * as RN from 'react-native';
import BookSpine from '../../src/components/notes/BookSpine';
import BookIndexList from '../../src/components/notes/BookIndexList';
import BookDrillDownPane from '../../src/components/notes/BookDrillDownPane';
import BookshelfView from '../../src/components/notes/BookshelfView';
import {
  buildBookShelves,
  getSpineTitleMaxHeight,
  SPINE_CHROME_RESERVE,
} from '../../src/utils/notesLibrary';
import { Note } from '../../src/types/note';

jest.mock('@expo/vector-icons', () => ({
  Ionicons: () => null,
}));

const LONG_BOOK_NAMES = [
  'Song of Solomon',
  '1 Thessalonians',
  '2 Thessalonians',
  '1 Chronicles',
  '2 Corinthians',
  'Deuteronomy',
  'Ecclesiastes',
] as const;

function makeBookNote(book: string, idx: number): Note {
  return {
    id: `note_${book}_${idx}`,
    userId: 'u1',
    user_id: 'u1',
    title: `Study on ${book}`,
    passage: {
      display: `${book} 1:1-4`,
      books: [book],
      segments: [{ book, startChapter: 1, startVerse: 1, endChapter: 1, endVerse: 4 }],
    },
    lightContent: 'Key observation',
    questionContent: '',
    arrowContent: '',
    content: '',
    tags: ['study'],
    visibility: 'private',
    createdAt: 1000 + idx,
    updatedAt: 1000 + idx,
    created_at: 1000 + idx,
    updated_at: 1000 + idx,
  };
}

describe('Small-device book name overflow protection (320px & 375px)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('bounds long book titles inside BookSpine without bleeding into top/bottom chrome', async () => {
    const notes = LONG_BOOK_NAMES.map((name, i) => makeBookNote(name, i));
    const shelves = buildBookShelves(notes, 'testament');
    const allEntries = shelves.flatMap((s) => s.books);

    for (const direction of ['down', 'up'] as const) {
      for (const entry of allEntries) {
        const { getByTestId } = await render(
          <BookSpine entry={entry} direction={direction} onPress={jest.fn()} />
        );

        const spineEl = getByTestId(`book-spine-${entry.book}`);
        const spineStyle = StyleSheet.flatten(spineEl.props.style);
        expect(spineStyle.width).toBeGreaterThanOrEqual(44);
        expect(spineStyle.width).toBeLessThanOrEqual(72);

        const titleBox = getByTestId(`book-spine-title-box-${entry.book}`);
        const boxStyle = StyleSheet.flatten(titleBox.props.style);
        const expectedMax = getSpineTitleMaxHeight(entry.spineHeight);
        expect(boxStyle.maxHeight).toBe(expectedMax);
        expect(boxStyle.maxHeight).toBeLessThanOrEqual(entry.spineHeight - SPINE_CHROME_RESERVE);
        expect(boxStyle.overflow).toBe('hidden');

        const titleEl = getByTestId(`book-spine-title-${entry.book}`);
        expect(titleEl.props.numberOfLines).toBe(1);
        expect(titleEl.props.ellipsizeMode).toBe('tail');
      }
    }
  });

  it.each([320, 375])(
    'truncates long book titles cleanly in BookIndexList rows on %ipx screens',
    async (viewportWidth) => {
      RN.Dimensions.set({
        window: { width: viewportWidth, height: 667, scale: 2, fontScale: 1 },
      });

      const notes = LONG_BOOK_NAMES.map((name, i) => makeBookNote(name, i));
      const shelves = buildBookShelves(notes, 'testament');

      const { getByTestId } = await render(
        <BookIndexList shelves={shelves} selectedBook={null} onSelectBook={jest.fn()} />
      );

      for (const book of LONG_BOOK_NAMES) {
        const titleEl = getByTestId(`book-index-title-${book}`);
        expect(titleEl.props.numberOfLines).toBe(1);
        expect(titleEl.props.ellipsizeMode).toBe('tail');
      }
    }
  );

  it.each([320, 375])(
    'truncates long book title in BookDrillDownPane header so Back and New note stay unclipped on %ipx screens',
    async (viewportWidth) => {
      RN.Dimensions.set({
        window: { width: viewportWidth, height: 667, scale: 2, fontScale: 1 },
      });

      const note = makeBookNote('Song of Solomon', 1);
      const { getByTestId } = await render(
        <BookDrillDownPane
          book="Song of Solomon"
          notes={[note]}
          chapters={[1, 2, 4]}
          selectedChapter={null}
          sortBy="canonical"
          sortReversed={false}
          showBackButton
          showNewNoteButton
          onBack={jest.fn()}
          onSelectChapter={jest.fn()}
          onChangeSort={jest.fn()}
          onChangeSortReversed={jest.fn()}
          onNewNote={jest.fn()}
          onOpenNote={jest.fn()}
        />
      );

      const titleEl = getByTestId('drilldown-book-title');
      expect(titleEl.props.numberOfLines).toBe(1);
      expect(titleEl.props.ellipsizeMode).toBe('tail');
      expect(getByTestId('drilldown-back-button')).toBeTruthy();
      expect(getByTestId('drilldown-new-note-button')).toBeTruthy();
    }
  );

  it('renders a multi-book BookshelfView with long book names cleanly on a 320px screen', async () => {
    RN.Dimensions.set({
      window: { width: 320, height: 568, scale: 2, fontScale: 1 },
    });

    const notes = LONG_BOOK_NAMES.map((name, i) => makeBookNote(name, i));
    const shelves = buildBookShelves(notes, 'testament');

    const { getByTestId } = await render(
      <BookshelfView
        shelves={shelves}
        selectedBook={null}
        arrangement="testament"
        displayMode="shelf"
        spineDirection="down"
        recentNotes={notes.slice(0, 3)}
        onSelectBook={jest.fn()}
        onChangeArrangement={jest.fn()}
        onToggleDisplayMode={jest.fn()}
        onSelectNote={jest.fn()}
        onSeeAllNotes={jest.fn()}
      />
    );

    expect(getByTestId('bookshelf-group-ot')).toBeTruthy();
    expect(getByTestId('bookshelf-group-nt')).toBeTruthy();
    for (const book of LONG_BOOK_NAMES) {
      expect(getByTestId(`book-spine-${book}`)).toBeTruthy();
    }
  });
});
