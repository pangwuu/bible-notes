/**
 * Integration Test for NotesBrowserScreen (app/(tabs)/notes.tsx)
 * Validates SHELVD bookshelf rendering, 5 shelf arrangements, Shelf/List toggle,
 * book drill-down & chapter chips, instant search bypass, unified filter sheet,
 * active filter chips across tabs, drafts, and Tablet/Desktop Master-Detail split.
 */

import React from 'react';
import { render, fireEvent, waitFor, act } from '@testing-library/react-native';
import * as RN from 'react-native';
import NotesBrowserScreen from '../../app/(tabs)/notes';
import * as notesService from '../../src/services/notesService';
import { Note } from '../../src/types/note';
import safeStorage from '../../src/utils/safeStorage';
import NotesPageLayoutButton from '../../src/components/notes/NotesPageLayoutButton';
import { PREFERENCES, resetPreferences, SYNCED_PREFERENCES } from '../../src/state/preferences';

const mockPush = jest.fn();

jest.mock('expo-router', () => {
  const ReactModule = require('react');
  return {
    useRouter: () => ({
      push: mockPush,
      replace: jest.fn(),
    }),
    useFocusEffect: (cb: () => void) => {
      ReactModule.useEffect(() => {
        cb();
      }, [cb]);
    },
  };
});

jest.mock('../../src/context/AuthContext', () => ({
  useAuth: () => ({
    user: { uid: 'user_123', email: 'test@user.com' },
  }),
}));

jest.mock('../../src/services/notesService', () => ({
  getUserNotes: jest.fn(),
}));

const mockNotes: Note[] = [
  {
    id: 'note_genesis',
    userId: 'user_123',
    user_id: 'user_123',
    title: 'Creation Story',
    passage: {
      display: 'Genesis 1:1-3',
      books: ['Genesis'],
      segments: [{ book: 'Genesis', startChapter: 1, startVerse: 1, endChapter: 1, endVerse: 3 }],
    },
    lightContent: 'God spoke light into being',
    questionContent: '',
    arrowContent: '',
    content: 'In the beginning God created...',
    tags: ['creation', 'origins'],
    visibility: 'friends',
    createdAt: 1000,
    updatedAt: 1000,
    created_at: 1000,
    updated_at: 1000,
  },
  {
    id: 'note_romans_8',
    userId: 'user_123',
    user_id: 'user_123',
    title: 'Justification by Faith',
    passage: {
      display: 'Romans 8:28',
      books: ['Romans'],
      segments: [{ book: 'Romans', startChapter: 8, startVerse: 28, endChapter: 8, endVerse: 28 }],
    },
    lightContent: '',
    questionContent: 'How does suffering produce endurance?',
    arrowContent: '',
    content: 'All things work together for good...',
    tags: ['faith', 'hope'],
    visibility: 'private',
    createdAt: 2000,
    updatedAt: 2000,
    created_at: 2000,
    updated_at: 2000,
  },
  {
    id: 'note_romans_3',
    userId: 'user_123',
    user_id: 'user_123',
    title: 'Righteousness Revealed',
    passage: {
      display: 'Romans 3:21-26',
      books: ['Romans'],
      segments: [{ book: 'Romans', startChapter: 3, startVerse: 21, endChapter: 3, endVerse: 26 }],
    },
    lightContent: '',
    questionContent: '',
    arrowContent: 'Rest in grace',
    content: 'But now the righteousness of God...',
    tags: ['grace'],
    visibility: 'friends',
    createdAt: 1500,
    updatedAt: 1500,
    created_at: 1500,
    updated_at: 1500,
  },
];

describe('NotesBrowserScreen (app/(tabs)/notes.tsx)', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    safeStorage._clearMemoryStore();
    await safeStorage.clear();
    resetPreferences();
    RN.Dimensions.set({ window: { width: 390, height: 844, scale: 2, fontScale: 1 } });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('displays EmptyState when user has no notes', async () => {
    (notesService.getUserNotes as jest.Mock).mockResolvedValue([]);

    const { getByText } = await render(<NotesBrowserScreen />);

    await waitFor(() => {
      expect(getByText(/No notes found/i)).toBeTruthy();
      expect(getByText(/Tap the button below to capture your first study note/i)).toBeTruthy();
    });
  });

  test('renders SHELVD bookshelves grouped by Old & New Testament and drills into a book with chapter jump chips', async () => {
    (notesService.getUserNotes as jest.Mock).mockResolvedValue(mockNotes);

    const { getByText, getByTestId, queryByText } = await render(<NotesBrowserScreen />);

    await waitFor(() => {
      expect(getByText('Old Testament')).toBeTruthy();
      expect(getByText('New Testament')).toBeTruthy();
      expect(getByTestId('book-spine-Genesis')).toBeTruthy();
      expect(getByTestId('book-spine-Romans')).toBeTruthy();
    });

    // Tap Romans spine to drill down
    await act(async () => {
      fireEvent.press(getByTestId('book-spine-Romans'));
    });

    await waitFor(() => {
      expect(getByTestId('drilldown-book-title')).toBeTruthy();
      expect(getByText('Justification by Faith')).toBeTruthy();
      expect(getByText('Righteousness Revealed')).toBeTruthy();
      expect(getByTestId('chapter-chip-3')).toBeTruthy();
      expect(getByTestId('chapter-chip-8')).toBeTruthy();
    });

    // Filter to Chapter 3 only
    await act(async () => {
      fireEvent.press(getByTestId('chapter-chip-3'));
    });

    expect(getByText('Righteousness Revealed')).toBeTruthy();
    expect(queryByText('Justification by Faith')).toBeNull();

    // Return to bookshelf
    await act(async () => {
      fireEvent.press(getByTestId('drilldown-back-button'));
    });

    expect(getByTestId('book-spine-Genesis')).toBeTruthy();
  });

  test('switches shelf arrangements and toggles between Shelf and List views', async () => {
    (notesService.getUserNotes as jest.Mock).mockResolvedValue(mockNotes);

    const { getByText, getByTestId } = await render(<NotesBrowserScreen />);

    await waitFor(() => {
      expect(getByTestId('arrangement-pill-genre')).toBeTruthy();
    });

    // Switch arrangement to Biblical section (genre)
    await act(async () => {
      fireEvent.press(getByTestId('arrangement-pill-genre'));
    });

    expect(getByText('Law & History')).toBeTruthy();
    expect(getByText('Epistles & Revelation')).toBeTruthy();

    // Toggle from Shelf to List view
    await act(async () => {
      fireEvent.press(getByTestId('toggle-books-display-mode'));
    });

    expect(getByTestId('book-index-row-Genesis')).toBeTruthy();
    expect(getByTestId('book-index-row-Romans')).toBeTruthy();
  });

  test('bypasses bookshelf for instant cross-book search results', async () => {
    (notesService.getUserNotes as jest.Mock).mockResolvedValue(mockNotes);

    const { getByTestId, getByText, queryByText } = await render(<NotesBrowserScreen />);

    await waitFor(() => {
      expect(getByTestId('book-spine-Genesis')).toBeTruthy();
    });

    await act(async () => {
      fireEvent.changeText(getByTestId('notes-search-input'), 'Creation');
    });

    expect(getByText('Creation Story')).toBeTruthy();
    expect(queryByText('Justification by Faith')).toBeNull();
  });

  test('filters via Tags tab and surfaces ActiveFilterChips across Books and All tabs', async () => {
    (notesService.getUserNotes as jest.Mock).mockResolvedValue(mockNotes);

    const { getByTestId, getByText, queryByText } = await render(<NotesBrowserScreen />);

    await waitFor(() => {
      expect(getByTestId('notes-tab-tags')).toBeTruthy();
    });

    // Switch to Tags tab and select #creation
    await act(async () => {
      fireEvent.press(getByTestId('notes-tab-tags'));
    });

    await act(async () => {
      fireEvent.press(getByTestId('tag-directory-row-creation'));
    });

    // Switches to All tab with #creation active and visible chip
    expect(getByTestId('active-chip-tag')).toBeTruthy();
    expect(getByText('Creation Story')).toBeTruthy();
    expect(queryByText('Justification by Faith')).toBeNull();

    // Switch back to Books tab: active chip remains visible (no hidden filter)
    await act(async () => {
      fireEvent.press(getByTestId('notes-tab-books'));
    });
    expect(getByTestId('active-chip-tag')).toBeTruthy();

    // Clear all filters restores Romans
    await act(async () => {
      fireEvent.press(getByTestId('active-chip-clear-all'));
    });
    expect(getByTestId('book-spine-Romans')).toBeTruthy();
  });

  describe('filter sheet only offers settings that affect the current view', () => {
    const SETTING_IDS = {
      sort: 'filter-sort-recent',
      arrangement: 'filter-arrangement-genre',
      spine: 'filter-spine-dir-down',
      visibility: 'filter-visibility-private',
      tag: 'filter-tag-all',
    };

    async function renderScreen() {
      (notesService.getUserNotes as jest.Mock).mockResolvedValue(mockNotes);
      const screen = await render(<NotesBrowserScreen />);
      await waitFor(() => expect(screen.getByTestId('book-spine-Romans')).toBeTruthy());
      const press = (id: string) =>
        act(async () => {
          fireEvent.press(screen.getByTestId(id));
        });
      const offered = () =>
        Object.entries(SETTING_IDS)
          .filter(([, id]) => screen.queryByTestId(id))
          .map(([name]) => name);
      return { ...screen, press, offered };
    }

    test('bookshelf: no note sorting, no Swedish Method section', async () => {
      const { press, offered, queryByText } = await renderScreen();
      await press('notes-filter-button');
      expect(offered()).toEqual(['arrangement', 'spine', 'visibility', 'tag']);
      expect(queryByText('Swedish Method section')).toBeNull();
    });

    test('book list: no spine direction', async () => {
      const { press, offered } = await renderScreen();
      await press('toggle-books-display-mode');
      await press('notes-filter-button');
      expect(offered()).toEqual(['arrangement', 'visibility', 'tag']);
    });

    test('all notes: sorting but no bookshelf settings', async () => {
      const { press, offered } = await renderScreen();
      await press('notes-tab-all');
      await press('notes-filter-button');
      expect(offered()).toEqual(['sort', 'visibility', 'tag']);
    });

    test('sort button in a book cycles all three orders and persists the choice', async () => {
      const setItem = jest.spyOn(safeStorage, 'setItem');
      const { press, getByTestId } = await renderScreen();
      const label = () => getByTestId('notes-sort-toggle').props.accessibilityLabel;
      await press('book-spine-Romans');
      expect(label()).toBe('Sort notes, currently Last edited');
      await press('notes-sort-toggle');
      expect(label()).toBe('Sort notes, currently Created');
      expect(setItem).toHaveBeenCalledWith('notes_sort_by', 'created');
      await press('notes-sort-toggle');
      expect(label()).toBe('Sort notes, currently Bible order');
      await press('notes-sort-toggle');
      expect(label()).toBe('Sort notes, currently Last edited');
      setItem.mockRestore();
    });

    test('reversing persists, and changing the order restores its default direction', async () => {
      const setItem = jest.spyOn(safeStorage, 'setItem');
      const { press, getByTestId } = await renderScreen();
      const label = () => getByTestId('notes-sort-direction').props.accessibilityLabel;
      await press('notes-tab-all');
      expect(label()).toBe('Reverse order, currently Newest first');
      await press('notes-sort-direction');
      expect(label()).toBe('Reverse order, currently Oldest first');
      expect(setItem).toHaveBeenCalledWith('notes_sort_reversed', 'true');
      await press('notes-filter-button');
      await press('filter-sort-recent');
      expect(label()).toBe('Reverse order, currently Oldest first');
      await press('filter-sort-canonical');
      expect(label()).toBe('Reverse order, currently First to last');
      await press('filter-sort-direction-reversed');
      expect(label()).toBe('Reverse order, currently Last to first');
      setItem.mockRestore();
    });

    test('sorting by created shows the created date on cards', async () => {
      const { press, queryByText, rerender } = await renderScreen();
      const created = new Date(2020, 2, 5).getTime();
      const edited = new Date(2021, 6, 5).getTime();
      (notesService.getUserNotes as jest.Mock).mockResolvedValue([
        { ...mockNotes[0], createdAt: created, updatedAt: edited },
      ]);
      await act(async () => {
        rerender(<NotesBrowserScreen key="reloaded" />);
      });
      await press('notes-tab-all');
      expect(queryByText('Jul 2021')).toBeTruthy();
      await press('notes-filter-button');
      await press('filter-sort-created');
      expect(queryByText('Mar 2020')).toBeTruthy();
      expect(queryByText('Jul 2021')).toBeNull();
    });

    test('inside a book: sorting, and only tags used in that book', async () => {
      const { press, offered, queryByTestId } = await renderScreen();
      await press('book-spine-Romans');
      await press('notes-filter-button');
      expect(offered()).toEqual(['sort', 'visibility', 'tag']);
      expect(queryByTestId('filter-tag-grace')).toBeTruthy();
      expect(queryByTestId('filter-tag-creation')).toBeNull();
    });

    test('tags tab: no filter button because nothing would change', async () => {
      const { press, queryByTestId } = await renderScreen();
      await press('notes-tab-tags');
      expect(queryByTestId('notes-filter-button')).toBeNull();
    });

    test('wide split: shows both book and note settings', async () => {
      RN.Dimensions.set({ window: { width: 1120, height: 800, scale: 2, fontScale: 1 } });
      const { press, offered } = await renderScreen();
      await press('notes-filter-button');
      expect(offered()).toEqual(['sort', 'arrangement', 'spine', 'visibility', 'tag']);
    });

    test('clearing filters from the sheet keeps the search text', async () => {
      const { press, getByTestId, queryByTestId } = await renderScreen();
      await act(async () => {
        fireEvent.changeText(getByTestId('notes-search-input'), 'Romans');
      });
      await press('notes-filter-button');
      await press('filter-visibility-private');
      expect(getByTestId('active-chip-visibility')).toBeTruthy();
      await press('filter-sheet-reset');
      expect(queryByTestId('active-chip-visibility')).toBeNull();
      expect(getByTestId('notes-search-input').props.value).toBe('Romans');
    });
  });

  test('renders Master-Detail split layout on Tablet/Desktop (>= 768px)', async () => {
    RN.Dimensions.set({ window: { width: 1120, height: 800, scale: 2, fontScale: 1 } });
    (notesService.getUserNotes as jest.Mock).mockResolvedValue(mockNotes);

    const { getByTestId, getByText } = await render(<NotesBrowserScreen />);

    await waitFor(() => {
      expect(getByTestId('notes-wide-split')).toBeTruthy();
      expect(getByTestId('wide-all-notes-button')).toBeTruthy();
      expect(getByTestId('book-spine-Romans')).toBeTruthy();
      expect(getByText('Creation Story')).toBeTruthy();
    });

    await act(async () => {
      fireEvent.press(getByTestId('book-spine-Romans'));
    });

    expect(getByTestId('drilldown-book-title')).toBeTruthy();
  });

  describe('layout button', () => {
    const setDevice = (width: number, height: number) => {
      const size = { width, height, scale: 2, fontScale: 1 };
      RN.Dimensions.set({ window: size, screen: size });
    };
    const tree = (
      <>
        <NotesPageLayoutButton />
        <NotesBrowserScreen />
      </>
    );

    test('switches a laptop to one pane and back, keeping the open book', async () => {
      setDevice(1440, 900);
      (notesService.getUserNotes as jest.Mock).mockResolvedValue(mockNotes);
      const view = await render(tree);
      await fireEvent.press(await view.findByTestId('book-spine-Romans'));

      await fireEvent.press(view.getByLabelText('Show books and notes separately'));
      expect(view.queryByTestId('notes-wide-split')).toBeNull();
      expect(view.getByTestId('drilldown-book-title')).toBeTruthy();
      expect(await safeStorage.getItem('notes_page_layout')).toBe('stacked');
      expect(await safeStorage.getItem('note_layout')).toBeNull();
      expect(SYNCED_PREFERENCES).not.toContain(PREFERENCES.notesPageLayout);

      await fireEvent.press(view.getByLabelText('Show books beside notes'));
      expect(view.getByTestId('notes-wide-split')).toBeTruthy();
      expect(view.getByTestId('drilldown-book-title')).toBeTruthy();
    });

    test.each([
      [390, 844, false],
      [932, 430, true],
    ])('is absent on a %ix%i phone, whose layout is unchanged', async (width, height, split) => {
      setDevice(width, height);
      await safeStorage.setItem('notes_page_layout', 'stacked');
      (notesService.getUserNotes as jest.Mock).mockResolvedValue(mockNotes);
      const view = await render(tree);
      await view.findByTestId('book-spine-Romans');
      expect(view.queryByLabelText(/Show books/)).toBeNull();
      expect(view.queryByTestId('notes-wide-split') !== null).toBe(split);
    });
  });
});

describe('NotesBrowserScreen loading and error states', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    RN.Dimensions.set({ window: { width: 390, height: 844, scale: 2, fontScale: 1 } });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('does not claim there are no notes while the first fetch is pending', async () => {
    const resolvers: Array<(notes: Note[]) => void> = [];
    (notesService.getUserNotes as jest.Mock).mockImplementation(
      () => new Promise<Note[]>((resolve) => { resolvers.push(resolve); })
    );
    const { queryByText, getByLabelText } = await render(<NotesBrowserScreen />);
    expect(getByLabelText('Loading notes')).toBeTruthy();
    expect(queryByText(/No notes found/i)).toBeNull();
    (notesService.getUserNotes as jest.Mock).mockResolvedValue([]);
    await act(async () => resolvers.forEach((r) => r([])));
    await waitFor(() => expect(queryByText(/No notes found/i)).toBeTruthy());
  });

  it('shows an inline message when the fetch fails', async () => {
    (notesService.getUserNotes as jest.Mock).mockRejectedValue(new Error('offline'));
    const { getByText } = await render(<NotesBrowserScreen />);
    await waitFor(() => expect(getByText(/Couldn't refresh your notes/i)).toBeTruthy());
  });
});

describe('NotesBrowserScreen unfinished drafts', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    RN.Dimensions.set({ window: { width: 390, height: 844, scale: 2, fontScale: 1 } });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('lists unfinished new-note drafts and resumes them in the editor', async () => {
    const { saveDraft } = require('../../src/services/noteDraftStore');
    await saveDraft({
      key: 'note_draft:user_123:new:abc',
      payload: {
        title: 'Half done',
        passage: mockNotes[0].passage,
        templateId: 'swedish',
        sections: [{ id: 'light', title: 'Key Idea', content: 'Some thoughts' }],
        tags: [],
        visibility: 'friends',
      },
      savedAt: Date.now(),
    });
    (notesService.getUserNotes as jest.Mock).mockResolvedValue(mockNotes);

    const { findByText, getByLabelText } = await render(<NotesBrowserScreen />);
    expect(await findByText('Unfinished note')).toBeTruthy();
    expect(await findByText('Half done')).toBeTruthy();

    await act(async () => {
      fireEvent.press(getByLabelText('Resume unfinished note'));
    });
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/note/edit',
      params: { draft: 'note_draft:user_123:new:abc' },
    });
  });
});
