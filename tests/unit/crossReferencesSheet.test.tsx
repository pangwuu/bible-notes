import React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { CrossReferencesSheet } from '../../src/components/bibleReader/CrossReferencesSheet';
import { fetchPassageText } from '../../src/services/bibleService';
import type { CrossReferenceTarget } from '../../src/services/crossReferenceService';

jest.mock('../../src/services/bibleService', () => ({ fetchPassageText: jest.fn() }));

const fetchPassage = fetchPassageText as jest.Mock;

const target = (book: string, bookIndex: number, chapter: number, verse: number): CrossReferenceTarget => ({
  book,
  bookIndex,
  startChapter: chapter,
  startVerse: verse,
  endChapter: chapter,
  endVerse: verse,
  votes: 1,
  display: `${book} ${chapter}:${verse}`,
});
const romans = target('Romans', 44, 5, 8);
const john = target('John', 42, 3, 16);

const renderSheet = (props: Partial<React.ComponentProps<typeof CrossReferencesSheet>> = {}) =>
  render(
    <CrossReferencesSheet
      visible
      onClose={jest.fn()}
      sourceLabel="1 John 4:9"
      references={[romans, john]}
      versionId={3034}
      translationLabel="BSB"
      {...props}
    />
  );

describe('CrossReferencesSheet', () => {
  beforeEach(() => {
    fetchPassage.mockReset().mockResolvedValue({
      verses: [{ verseNumber: 8, text: 'But God proves His love' }],
      attribution: 'Berean Standard Bible',
    });
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  test('says so when a verse has no cross references', async () => {
    const { getByText } = await renderSheet({ references: [] });
    expect(getByText('No cross references for this verse.')).toBeTruthy();
    expect(fetchPassage).not.toHaveBeenCalled();
  });

  test('loads a reference when it is opened, and widens it on request', async () => {
    const { getByLabelText, findByText, getByText } = await renderSheet();
    expect(fetchPassage).not.toHaveBeenCalled();

    await fireEvent.press(getByLabelText('Open Romans 5:8'));
    expect(await findByText(/But God proves His love/)).toBeTruthy();
    expect(getByText('Berean Standard Bible')).toBeTruthy();
    expect(fetchPassage).toHaveBeenLastCalledWith('Romans 5:8', { versionId: 3034 });

    await fireEvent.press(getByLabelText('Show nearby'));
    expect(fetchPassage).toHaveBeenLastCalledWith('Romans 5:6-10', { versionId: 3034 });
    await fireEvent.press(getByLabelText('Show chapter'));
    expect(fetchPassage).toHaveBeenLastCalledWith('Romans 5:1-21', { versionId: 3034 });
  });

  test('shows a message when the text cannot be loaded', async () => {
    fetchPassage.mockRejectedValue(new Error('offline'));
    const { getByLabelText, findByText } = await renderSheet();
    await fireEvent.press(getByLabelText('Open Romans 5:8'));
    expect(await findByText('No Scripture text available.')).toBeTruthy();
  });

  test('a slow reply for one reference never appears under another', async () => {
    let deliverRomans: (value: unknown) => void = () => {};
    fetchPassage
      .mockImplementationOnce(() => new Promise((resolve) => (deliverRomans = resolve)))
      .mockResolvedValueOnce({ verses: [{ verseNumber: 16, text: 'For God so loved' }] });
    const { getByLabelText, findByText, queryByText } = await renderSheet();

    await fireEvent.press(getByLabelText('Open Romans 5:8'));
    await fireEvent.press(getByLabelText('Open John 3:16'));
    expect(await findByText(/For God so loved/)).toBeTruthy();

    await act(async () => deliverRomans({ verses: [{ verseNumber: 8, text: 'But God proves His love' }] }));
    expect(queryByText(/But God proves His love/)).toBeNull();
    expect(queryByText(/For God so loved/)).toBeTruthy();
  });

  test('adds the chosen span to the passages, but not one already there', async () => {
    const onAddPassage = jest.fn();
    const { getByLabelText } = await renderSheet({
      onAddPassage,
      isPassageIncluded: (segment) => segment.startVerse === 8,
    });
    await fireEvent.press(getByLabelText('Open Romans 5:8'));
    await waitFor(() => getByLabelText('Verse already in passages'));

    await fireEvent.press(getByLabelText('Verse already in passages'));
    expect(onAddPassage).not.toHaveBeenCalled();
    await fireEvent.press(getByLabelText('Add nearby to passages'));
    expect(onAddPassage).toHaveBeenCalledWith(
      expect.objectContaining({ book: 'Romans', startVerse: 6, endVerse: 10 })
    );
  });

  test('links the reference to a note section', async () => {
    const onAttachReference = jest.fn();
    const { getByLabelText } = await renderSheet({
      onAttachReference,
      availableSections: [{ id: 'light', title: 'Key Idea' } as any],
    });
    await fireEvent.press(getByLabelText('Open John 3:16'));
    await fireEvent.press(getByLabelText('Add John 3:16 to Key Idea'));
    expect(onAttachReference).toHaveBeenCalledWith(john, 'light');
  });
});
