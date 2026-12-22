import React from 'react';
import { Text } from 'react-native';
import { act, fireEvent, waitFor } from '@testing-library/react-native';
import { PaperProvider } from 'react-native-paper';
import { Tabs, router } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import BibleReader from '../../src/components/bibleReader/BibleReader';
import { PassageReference } from '../../src/types/note';

jest.mock('../../src/services/bibleService', () => ({
  ...jest.requireActual('../../src/services/bibleService'),
  fetchPassageText: jest.fn(async () => ({
    verses: [{ verse: 16, text: 'For God so loved the world' }],
    text: 'For God so loved the world',
    translation: 'ESV',
    source: 'cache',
    cached: true,
  })),
}));

const passage: PassageReference = {
  display: 'John 3',
  segments: [{ book: 'John', startChapter: 3, startVerse: 1, endChapter: 3, endVerse: 36 }],
} as PassageReference;

const Layout = () => (
  <PaperProvider>
    <Tabs />
  </PaperProvider>
);

describe('docked verse action bar across tabs', () => {
  it('disappears when another tab is opened and stays cleared on return', async () => {
    const screen = await renderRouter(
      {
        _layout: Layout,
        bible: () => <BibleReader passage={passage} actionBarPlacement="docked" />,
        notes: () => <Text>notes screen</Text>,
      },
      { initialUrl: '/bible' }
    );

    const verse = await waitFor(() => screen.getByText(/For God so loved/));
    await act(async () => {
      fireEvent.press(verse);
    });
    expect(screen.getByLabelText('Clear selection')).toBeTruthy();

    await act(async () => {
      router.navigate('/notes');
    });
    expect(screen.getByText('notes screen')).toBeTruthy();
    expect(screen.queryByLabelText('Clear selection')).toBeNull();

    await act(async () => {
      router.navigate('/bible');
    });
    expect(screen.queryByLabelText('Clear selection')).toBeNull();
  });
});
