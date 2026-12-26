import { act, renderHook } from '@testing-library/react-native';
import { useVersePreview } from '../../src/hooks/useVersePreview';
import type { PreviewPassage } from '../../src/components/VersePreviewModal';
import { fetchPassageText } from '../../src/services/bibleService';
import { createPassageReference } from '../../src/utils/passageParser';

jest.mock('../../src/services/bibleService', () => ({ fetchPassageText: jest.fn() }));

const fetchPassage = fetchPassageText as jest.Mock;
const passage = createPassageReference([
  { book: 'Romans', startChapter: 8, startVerse: 1, endChapter: 8, endVerse: 11 },
]);
const verses = [1, 2, 3, 4].map((n) => ({ verseNumber: n, text: `verse ${n}` }));

/** The preview's words as one string, headings and messages included. */
const previewText = ({ passages }: { passages: PreviewPassage[] }) =>
  passages
    .flatMap((p) => [p.heading ?? '', p.verses.length ? p.verses.map((v) => v.text).join(' ') : p.message ?? ''])
    .join(' ');

const openPreview = async (...args: Parameters<ReturnType<typeof useVersePreview>['openVersePreview']>) => {
  const { result } = await renderHook(() => useVersePreview({ passage, translation: 'BSB' }));
  await act(async () => {
    await result.current.openVersePreview(...args);
  });
  return result;
};

describe('useVersePreview', () => {
  beforeEach(() => {
    fetchPassage.mockReset().mockResolvedValue({ verses, attribution: 'Berean Standard Bible' });
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  test('opens straight away in a loading state, then shows the verses', async () => {
    let deliver: (value: unknown) => void = () => {};
    fetchPassage.mockImplementationOnce(() => new Promise((resolve) => (deliver = resolve)));
    const { result } = await renderHook(() => useVersePreview({ passage, translation: 'BSB' }));

    let opening: Promise<void>;
    await act(async () => {
      opening = result.current.openVersePreview(2, 3, { book: 'Romans', chapter: 8 });
    });
    expect(result.current.previewVerseData).toMatchObject({ visible: true, loading: true, passages: [] });

    await act(async () => {
      deliver({ verses, attribution: 'Berean Standard Bible' });
      await opening;
    });
    const { loading, attribution } = result.current.previewVerseData;
    const verseText = previewText(result.current.previewVerseData);
    expect(loading).toBe(false);
    expect(attribution).toBe('Berean Standard Bible');
    expect(verseText).toContain('verse 2');
    expect(verseText).toContain('verse 3');
    expect(verseText).not.toContain('verse 4');
  });

  test('shows only the picked verses when they are not consecutive', async () => {
    const result = await openPreview(1, 3, { book: 'Romans', chapter: 8, verses: [1, 3] });
    expect(previewText(result.current.previewVerseData)).not.toContain('verse 2');
  });

  test('offers "view in context" only for verses inside the open passage', async () => {
    const inside = await openPreview(2, 3, { book: 'Romans', chapter: 8 });
    expect(inside.current.previewVerseData.canJumpToPassage).toBe(true);
    const outside = await openPreview(16, 16, { book: 'John', chapter: 3 });
    expect(outside.current.previewVerseData.canJumpToPassage).toBe(false);
  });

  test('looks up the referenced book rather than the open passage', async () => {
    await openPreview(1, 2, { book: 'Jn', chapter: 3 });
    expect(fetchPassage.mock.calls[0][0].segments).toEqual([
      expect.objectContaining({ book: 'John', startChapter: 3, startVerse: 1, endVerse: 2 }),
    ]);
  });

  test('a slow reply for the previous verse does not replace the current one', async () => {
    let deliverFirst: (value: unknown) => void = () => {};
    fetchPassage.mockImplementationOnce(() => new Promise((resolve) => (deliverFirst = resolve)));
    const { result } = await renderHook(() => useVersePreview({ passage, translation: 'BSB' }));

    let first: Promise<void>;
    await act(async () => {
      first = result.current.openVersePreview(1, 1, { book: 'Romans', chapter: 8 });
    });
    await act(async () => result.current.openVersePreview(2, 2, { book: 'Romans', chapter: 8 }));
    await act(async () => {
      deliverFirst({ verses });
      await first;
    });
    expect(previewText(result.current.previewVerseData)).toContain('verse 2');
  });

  test('stops loading when the text cannot be fetched', async () => {
    fetchPassage.mockRejectedValueOnce(new Error('offline'));
    const result = await openPreview(1, 1, { book: 'Romans', chapter: 8 });
    expect(result.current.previewVerseData).toMatchObject({ visible: true, loading: false, passages: [] });
  });

  test('one failed part of a compound reference does not hide the others', async () => {
    fetchPassage.mockRejectedValueOnce(new Error('offline'));
    const result = await openPreview(1, 1, {
      segments: [
        { book: 'Romans', chapter: 8, verses: [1], startVerse: 1, endVerse: 1 },
        { book: 'John', chapter: 3, verses: [2], startVerse: 2, endVerse: 2 },
      ],
    });

    const { canJumpToPassage, loading } = result.current.previewVerseData;
    const verseText = previewText(result.current.previewVerseData);
    expect(verseText).toContain('Could not load [Romans 8:');
    expect(verseText).toContain('verse 2');
    expect(canJumpToPassage).toBe(false);
    expect(loading).toBe(false);
  });

  test('without a passage or a book there is nothing to fetch', async () => {
    const { result } = await renderHook(() => useVersePreview());
    await act(async () => {
      await result.current.openVersePreview(1, 1);
    });
    expect(fetchPassage).not.toHaveBeenCalled();
    expect(result.current.previewVerseData.loading).toBe(false);
  });

  test('closing keeps the text so it does not flicker away while the sheet animates out', async () => {
    const result = await openPreview(1, 1, { book: 'Romans', chapter: 8 });
    const { passages } = result.current.previewVerseData;
    await act(async () => result.current.closeVersePreview());
    expect(result.current.previewVerseData).toMatchObject({ visible: false, passages });
  });
});
