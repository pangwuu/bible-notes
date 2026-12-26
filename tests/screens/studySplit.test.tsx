/** The Bible beside a note on tablets and laptops, and the single column on phones. */

import React from 'react';
import { Dimensions, Text, TextInput } from 'react-native';
import { act, fireEvent, render, waitFor, within } from '@testing-library/react-native';
import { Portal } from 'react-native-paper';
import NoteEditScreen from '../../app/note/edit';
import NoteDetailScreen from '../../app/note/[id]';
import StudySplit from '../../src/components/note/StudySplit';
import NoteLayoutButton from '../../src/components/note/NoteLayoutButton';
import { PREFERENCES, resetPreferences, setPreference, SYNCED_PREFERENCES } from '../../src/state/preferences';
import safeStorage from '../../src/utils/safeStorage';
import * as notesService from '../../src/services/notesService';
import { STUDY_SPLIT_SIZING, NOTE_PANE_MIN_WIDTH, fitsStudySplit } from '../../src/utils/studySplit';

let mockParams: Record<string, string> = {};

jest.mock('expo-router', () => {
  const router = { back: jest.fn(), replace: jest.fn(), canGoBack: () => true, push: jest.fn() };
  const navigation = { setOptions: jest.fn(), addListener: jest.fn(() => () => {}) };
  return {
    useRouter: () => router,
    useNavigation: () => navigation,
    useLocalSearchParams: () => mockParams,
    useFocusEffect: (cb: () => void) => require('react').useEffect(cb, [cb]),
  };
});

jest.mock('../../src/context/AuthContext', () => {
  const value = {
    user: { uid: 'author_1' },
    profile: { uid: 'author_1', username: 'author', settings: { enable_friends: false } },
  };
  return { useAuth: () => value };
});

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('../../src/services/notesService', () => ({
  parseNoteId: (id: string) => id,
  getNote: jest.fn(),
  getUserNotes: jest.fn().mockResolvedValue([]),
  getUserTags: jest.fn().mockResolvedValue([]),
}));

jest.mock('../../src/services/bibleService', () => ({
  ...jest.requireActual('../../src/services/bibleService'),
  fetchPassageText: jest.fn().mockResolvedValue({
    verses: [{ verseNumber: 28, text: 'And we know that all things work together' }],
    text: '',
    translation: 'KJV',
    source: 'youversion',
    cached: false,
  }),
}));

const note = {
  id: 'note_1',
  user_id: 'author_1',
  title: 'My Romans study',
  passage: {
    display: 'Romans 8:28',
    books: ['Romans'],
    segments: [{ book: 'Romans', startChapter: 8, startVerse: 28, endChapter: 8, endVerse: 28 }],
  },
  templateId: 'swedish',
  sections: [{ id: 'light', title: 'Key Idea', content: 'God works for good' }],
  tags: [],
  visibility: 'private',
};

function setDevice(width: number, height: number) {
  const size = { width, height, scale: 2, fontScale: 1 };
  Dimensions.set({ window: size, screen: size });
}

const PHONE = [390, 844] as const;
const PHONE_SIDEWAYS = [932, 430] as const;
const TABLET = [820, 1180] as const;
const LAPTOP = [1440, 900] as const;

beforeEach(async () => {
  mockParams = {};
  await safeStorage.clear();
  resetPreferences();
  (notesService.getNote as jest.Mock).mockResolvedValue(note);
});

describe('when the Bible and a note fit side by side', () => {
  it.each([
    ['phone', PHONE, false],
    ['phone on its side', PHONE_SIDEWAYS, false],
    ['iPad mini', [744, 1133], true],
    ['tablet', TABLET, true],
    ['laptop', LAPTOP, true],
  ] as const)('%s', (_name, [width, height], expected) => {
    expect(fitsStudySplit(width, { width, height })).toBe(expected);
  });

  it('stays single column in a narrow laptop window', () => {
    expect(fitsStudySplit(600, { width: 1440, height: 900 })).toBe(false);
  });

  it.each([720, 768, 1024, 1440, 2560])('leaves the note enough room at %ipx', (width) => {
    const bible = STUDY_SPLIT_SIZING.defaultWidth(width);
    expect(bible).toBeGreaterThanOrEqual(STUDY_SPLIT_SIZING.minWidth);
    expect(width - bible).toBeGreaterThanOrEqual(NOTE_PANE_MIN_WIDTH);
  });
});

describe.each([
  ['editor', NoteEditScreen],
  ['saved note', NoteDetailScreen],
])('%s', (_name, Screen) => {
  beforeEach(() => {
    mockParams = { id: 'note_1' };
  });

  it('puts the passage in its own pane on a laptop, once', async () => {
    setDevice(...LAPTOP);
    const view = await render(
      <Portal.Host>
        <Screen />
      </Portal.Host>
    );
    const pane = await view.findByTestId('bible-pane');
    await waitFor(() => expect(within(pane).getByText(/all things work together/)).toBeTruthy());
    expect(view.getAllByText(/all things work together/)).toHaveLength(1);
    expect(within(pane).queryByText('Key Idea')).toBeNull();
    expect(view.getByText('Key Idea')).toBeTruthy();
  });

  it('stacks on a laptop when that was chosen, for every note', async () => {
    setDevice(...LAPTOP);
    setPreference(PREFERENCES.noteLayout, 'stacked');
    const view = await render(
      <Portal.Host>
        <Screen />
      </Portal.Host>
    );
    await waitFor(() => expect(view.getByText(/all things work together/)).toBeTruthy());
    expect(view.queryByTestId('bible-pane')).toBeNull();
  });

  it('keeps the passage above the note on a phone', async () => {
    setDevice(...PHONE);
    const view = await render(
      <Portal.Host>
        <Screen />
      </Portal.Host>
    );
    await waitFor(() => expect(view.getByText(/all things work together/)).toBeTruthy());
    expect(view.queryByTestId('bible-pane')).toBeNull();
    expect(view.queryByTestId('notes-wide-rail')).toBeNull();
  });
});

it('asks for a passage in the Bible pane when a new note has none', async () => {
  setDevice(...TABLET);
  const view = await render(<NoteEditScreen />);
  expect(within(view.getByTestId('bible-pane')).getByText('Choose a passage')).toBeTruthy();
});

it('keeps the note mounted when the window crosses between layouts', async () => {
  setDevice(...LAPTOP);
  const onMount = jest.fn();
  const Note = () => {
    React.useEffect(onMount, []);
    return <TextInput />;
  };
  const tree = (isSplit: boolean) => (
    <StudySplit
      isSplit={isSplit}
      bible={<Text>passage</Text>}
      bibleScrollRef={{ current: null }}
      dockedBarHeight={0}
    >
      <Note />
    </StudySplit>
  );
  const view = await render(tree(true));
  await view.rerender(tree(false));
  expect(view.queryByText('passage')).toBeNull();
  await act(async () => {
    await view.rerender(tree(true));
  });
  expect(view.getByText('passage')).toBeTruthy();
  expect(onMount).toHaveBeenCalledTimes(1);
});

describe('layout button', () => {
  it('switches and remembers the choice on this device only', async () => {
    setDevice(...LAPTOP);
    const view = await render(<NoteLayoutButton />);
    await fireEvent.press(view.getByLabelText('Stack Bible above note'));
    expect(await safeStorage.getItem('note_layout')).toBe('stacked');
    await fireEvent.press(view.getByLabelText('Show Bible beside note'));
    expect(await safeStorage.getItem('note_layout')).toBe('split');
    expect(SYNCED_PREFERENCES).not.toContain(PREFERENCES.noteLayout);
  });

  it.each([PHONE, PHONE_SIDEWAYS])('is absent on a phone (%i wide)', async (width, height) => {
    setDevice(width, height);
    const view = await render(<NoteLayoutButton />);
    expect(view.queryByRole('button')).toBeNull();
  });
});
