import React from 'react';
import { StyleSheet } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { colors } from '../../src/constants/theme';
import { setVerseLayout } from '../../src/hooks/useVerseLayout';
import { PREFERENCES, resetPreferences, setPreference } from '../../src/state/preferences';
import safeStorage from '../../src/utils/safeStorage';
import VersePill from '../../src/components/VersePill';
import VersePreviewModal from '../../src/components/VersePreviewModal';

jest.mock('@expo/vector-icons', () => ({
  Ionicons: () => null,
}));

// Recursive text extractor for React element trees
function extractText(element: any): string {
  if (!element) return '';
  if (typeof element === 'string' || typeof element === 'number') {
    return String(element);
  }
  if (Array.isArray(element)) {
    return element.map(extractText).join(' ');
  }
  if (element.props && element.props.children) {
    return extractText(element.props.children);
  }
  return '';
}

describe('VersePill Component', () => {
  it('renders single and ranged verse pill element correctly', () => {
    const singleElement = <VersePill startVerse={5} endVerse={5} color="#E3A53D" onPress={jest.fn()} />;
    const singleTree = (VersePill as any)(singleElement.props);
    const textSingle = extractText(singleTree);
    expect(textSingle).toContain('v. 5');

    const rangeElement = <VersePill startVerse={1} endVerse={3} color="#E3A53D" onPress={jest.fn()} />;
    const rangeTree = (VersePill as any)(rangeElement.props);
    const textRange = extractText(rangeTree);
    expect(textRange).toContain('v. 1–3');

    const canonicalElement = <VersePill startVerse={1} endVerse={1} book="Matthew" chapter={1} color="#E3A53D" onPress={jest.fn()} />;
    const canonicalTree = (VersePill as any)(canonicalElement.props);
    const textCanonical = extractText(canonicalTree);
    expect(textCanonical).toContain('Matt 1:1');
    const outOfRangeElement = <VersePill startVerse={21} endVerse={21} book="Mark" chapter={21} color="#E3A53D" onPress={jest.fn()} />;
    const outOfRangeTree = (VersePill as any)(outOfRangeElement.props);
    const textOutOfRange = extractText(outOfRangeTree);
    expect(textOutOfRange).toContain('Mark 21:21');
  });

  it('triggers onPress when clicked', () => {
    const onPressMock = jest.fn();
    const element = <VersePill startVerse={2} endVerse={4} onPress={onPressMock} />;
    const tree = (VersePill as any)(element.props);
    // tree is View -> children[0] is Pressable with onPress
    const mainPressable = tree.props.children[0];
    expect(mainPressable.props.onPress).toBe(onPressMock);
    mainPressable.props.onPress();
    expect(onPressMock).toHaveBeenCalledTimes(1);
  });

  it('renders remove button and triggers onRemove', () => {
    const onRemoveMock = jest.fn();
    const element = <VersePill startVerse={2} endVerse={4} onPress={jest.fn()} onRemove={onRemoveMock} />;
    const tree = (VersePill as any)(element.props);
    // tree is View -> children[1] is onRemove Pressable
    const removeBtn = tree.props.children[1];
    expect(removeBtn).toBeDefined();
    expect(removeBtn.props.onPress).toBe(onRemoveMock);
    removeBtn.props.onPress();
    expect(onRemoveMock).toHaveBeenCalledTimes(1);
  });
});

describe('VersePreviewModal Component', () => {
  const renderModal = (props: Partial<React.ComponentProps<typeof VersePreviewModal>> = {}) =>
    render(
      <VersePreviewModal
        visible
        passageRef="Romans 12:1–2"
        startVerse={1}
        endVerse={2}
        passages={[
          {
            verses: [
              { verseNumber: 1, text: 'I appeal to you therefore, brothers' },
              { verseNumber: 2, text: 'Do not be conformed' },
            ],
          },
        ]}
        translation="ESV"
        onClose={jest.fn()}
        {...props}
      />
    );

  beforeEach(async () => {
    await safeStorage.clear();
    resetPreferences();
  });

  it('renders verse preview text and handles view in context callback', async () => {
    const onClose = jest.fn();
    const onViewInContext = jest.fn();
    const { getByText, getByLabelText } = await renderModal({ onClose, onViewInContext });

    expect(getByText('Romans 12:1–2 (v. 1–2)')).toBeTruthy();
    expect(getByText(/I appeal to you therefore, brothers/)).toBeTruthy();
    await fireEvent.press(getByLabelText('Jump to Scripture passage'));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onViewInContext).toHaveBeenCalledTimes(1);
  });

  it('formats verse numbers like the reader instead of writing "1."', async () => {
    const { getByText, queryByText } = await renderModal();
    expect(StyleSheet.flatten(getByText('1 ').props.style)).toMatchObject({
      color: colors.accent.keyIdea,
      fontSize: 11,
    });
    expect(queryByText(/1\. /)).toBeNull();
  });

  it('follows the verse number and text size settings', async () => {
    const { queryByText, getByText } = await renderModal();
    expect(getByText('1 ')).toBeTruthy();
    await act(async () => {
      setPreference(PREFERENCES.bibleTextSize, 22);
      setPreference(PREFERENCES.showVerseNumbers, false);
    });
    expect(queryByText('1 ')).toBeNull();
    expect(StyleSheet.flatten(getByText(/I appeal to you.*Do not be conformed/s).props.style).fontSize).toBe(22);
  });

  it('follows the verse layout setting', async () => {
    const { getByText } = await renderModal();
    await act(async () => setVerseLayout('verse-per-line'));
    const verbatim = { normalizer: (text: string) => text };
    expect(getByText(/brothers \n2 Do not/, verbatim)).toBeTruthy();
    await act(async () => setVerseLayout('paragraphs'));
    expect(getByText(/brothers 2 Do not/, verbatim)).toBeTruthy();
  });

  it('titles each part of a compound reference and says which part failed', async () => {
    const { getByText } = await renderModal({
      passages: [
        { heading: 'John 3:16', verses: [{ verseNumber: 16, text: 'For God so loved' }], message: 'None' },
        { heading: 'Romans 5:8', verses: [], message: 'Could not load [Romans 5:8].' },
      ],
    });
    expect(getByText('John 3:16')).toBeTruthy();
    expect(getByText(/For God so loved/)).toBeTruthy();
    expect(getByText('Could not load [Romans 5:8].')).toBeTruthy();
  });

  it('hides jump button when canJumpToPassage is false', async () => {
    const { queryByText } = await renderModal({ onViewInContext: jest.fn(), canJumpToPassage: false });
    expect(queryByText('Jump to Passage')).toBeNull();
  });

  it('renders canonical book/chapter and compound verses in header', async () => {
    const { getByText } = await renderModal({ endVerse: 10, book: 'Matthew', chapter: 1, verses: [1, 2, 3, 10] });
    expect(getByText('Matt 1:1–3, 10')).toBeTruthy();
  });

  it('shows a loading message, then an empty message when there is no text', async () => {
    const { getByText, rerender } = await renderModal({ passages: [], loading: true });
    expect(getByText('Loading Bible verses...')).toBeTruthy();
    await rerender(
      <VersePreviewModal visible passageRef="" startVerse={1} endVerse={1} passages={[{ verses: [] }]} onClose={jest.fn()} />
    );
    expect(getByText('No Bible text available.')).toBeTruthy();
  });

  it('triggers onClose when backdrop overlay is pressed', async () => {
    const onClose = jest.fn();
    const { getByLabelText } = await renderModal({ onClose });
    await fireEvent.press(getByLabelText('Dismiss verse preview'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('resolves correct book context for secondary passage segments via secIdx', () => {
    const { ScriptureView } = require('../../src/components/bibleReader/ScriptureView');
    const onToggleMock = jest.fn();

    const targetPassage = {
      display: 'Matthew 1:1-3, Mark 1:1-3',
      segments: [
        { book: 'Matthew', startChapter: 1, startVerse: 1, endChapter: 1, endVerse: 3 },
        { book: 'Mark', startChapter: 1, startVerse: 1, endChapter: 1, endVerse: 3 },
      ],
    };

    const passageResult = {
      verses: [
        { verseNumber: 1, text: 'Matt v1' },
        { verseNumber: 2, text: 'Matt v2' },
        { verseNumber: 1, text: 'Mark v1' },
        { verseNumber: 2, text: 'Mark v2' },
      ],
      text: 'Combined text',
      sections: [
        {
          title: 'Matthew 1:1–3',
          verses: [{ verseNumber: 2, text: 'Matt v2' }],
          text: 'Matt v2',
          // no segment property on section to test fallback via secIdx
        },
        {
          title: 'Mark 1:1–3',
          verses: [{ verseNumber: 2, text: 'Mark v2' }],
          text: 'Mark v2',
          // no segment property on section to test fallback via secIdx
        },
      ],
      translation: 'ESV' as const,
      source: 'cache' as const,
      cached: true,
    };

    const element = (
      <ScriptureView
        loading={false}
        isOfflineEmpty={false}
        passageResult={passageResult}
        selectedTranslation="ESV"
        targetPassage={targetPassage as any}
        fontSize={16}
        showVerseNumbers={true}
        selectedVerses={new Set()}
        onToggleVerse={onToggleMock}
        onRetry={jest.fn()}
      />
    );

    const tree = (ScriptureView as any)(element.props);
    expect(tree).toBeDefined();

    // Verify sections render
    const contentWrapper = tree;
    const scriptureContainer = contentWrapper.props.children[0];
    const sectionsRendered = scriptureContainer.props.children;
    expect(sectionsRendered.length).toBe(2);

    // Section 1 (Mark) should render verse 2 with Mark context
    const markSection = sectionsRendered[1];
    const verseParagraph = markSection.props.children[1];
    const markVerseItem = verseParagraph.props.children[0];

    // Toggle verse in Mark section
    markVerseItem.props.onToggle(2);
    expect(onToggleMock).toHaveBeenCalledWith(2, { book: 'Mark', chapter: 1 });
  });
});


