import React from 'react';
import renderer from 'react-test-renderer';
import { StyleSheet, Text } from 'react-native';
import NoteCard from '../../src/components/NoteCard';
import RandomReflectionCard from '../../src/components/RandomReflectionCard';
import { NoteCompositionSpine } from '../../src/components/NoteCompositionSpine';
import { colors } from '../../src/constants/theme';
import { Note } from '../../src/types/note';

jest.mock('@expo/vector-icons', () => ({
  Ionicons: () => null,
  MaterialCommunityIcons: () => null,
}));

const baseNote: Note = {
  id: 'spine_test_1',
  userId: 'user_1',
  user_id: 'user_1',
  passage: {
    display: 'John 3:16',
    books: ['John'],
    segments: [{ book: 'John', startChapter: 3, startVerse: 16, endChapter: 3, endVerse: 16 }],
  },
  sections: [],
  lightContent: '',
  questionContent: '',
  arrowContent: '',
  content: '',
  tags: [],
  visibility: 'private',
  createdAt: 1000,
  updatedAt: 1000,
  created_at: 1000,
  updated_at: 1000,
};

function findHostByTestId(root: renderer.ReactTestInstance, testID: string) {
  return root.findAll((node) => typeof node.type === 'string' && node.props.testID === testID);
}

describe('NoteCompositionSpine & card integration', () => {
  describe('NoteCompositionSpine', () => {
    it('renders nothing when segments are empty', () => {
      let component: renderer.ReactTestRenderer | undefined;
      renderer.act(() => {
        component = renderer.create(<NoteCompositionSpine segments={[]} />);
      });
      expect(component!.toJSON()).toBeNull();
    });

    it('renders proportional flex segments with expected colors', () => {
      let component: renderer.ReactTestRenderer | undefined;
      renderer.act(() => {
        component = renderer.create(
          <NoteCompositionSpine
            segments={[
              { id: 'light', title: 'Key Idea', color: colors.accent.keyIdea, length: 75, ratio: 0.75 },
              { id: 'question', title: 'Question', color: colors.accent.question, length: 25, ratio: 0.25 },
            ]}
          />
        );
      });

      const root = component!.root;
      const spine = findHostByTestId(root, 'note-composition-spine')[0];
      expect(spine.props.accessibilityElementsHidden).toBe(true);

      const seg1 = findHostByTestId(root, 'spine-segment-light')[0];
      const seg2 = findHostByTestId(root, 'spine-segment-question')[0];
      expect(StyleSheet.flatten(seg1.props.style)).toMatchObject({
        flex: 0.75,
        backgroundColor: colors.accent.keyIdea,
      });
      expect(StyleSheet.flatten(seg2.props.style)).toMatchObject({
        flex: 0.25,
        backgroundColor: colors.accent.question,
      });
    });
  });

  describe('NoteCard spine & icon cap', () => {
    it('omits spine and preserves neutral borderHairline when note is empty', () => {
      let component: renderer.ReactTestRenderer | undefined;
      renderer.act(() => {
        component = renderer.create(<NoteCard note={baseNote} onPress={jest.fn()} />);
      });

      const root = component!.root;
      expect(findHostByTestId(root, 'note-composition-spine')).toHaveLength(0);

      const cardJson = component!.toJSON() as renderer.ReactTestRendererJSON;
      const flatStyle = StyleSheet.flatten(cardJson.props.style);
      expect(flatStyle.borderWidth).toBe(1);
      expect(flatStyle.borderColor).toBe(colors.borderHairline);
      expect(flatStyle.borderLeftWidth).toBeUndefined();
      expect(cardJson.props.accessibilityLabel).toBe('Note on John 3:16');
    });

    it('renders composition spine, sets borderLeftWidth: 0, and summarizes sections in accessibilityLabel', () => {
      const multiSectionNote: Note = {
        ...baseNote,
        sections: [
          { id: 'light', title: 'Key Idea', content: 'a'.repeat(60) },
          { id: 'arrow', title: 'Application', content: 'b'.repeat(40) },
        ],
      };

      let component: renderer.ReactTestRenderer | undefined;
      renderer.act(() => {
        component = renderer.create(<NoteCard note={multiSectionNote} onPress={jest.fn()} />);
      });

      const root = component!.root;
      expect(findHostByTestId(root, 'note-composition-spine')).toHaveLength(1);
      expect(findHostByTestId(root, 'spine-segment-light')).toHaveLength(1);
      expect(findHostByTestId(root, 'spine-segment-arrow')).toHaveLength(1);

      const cardJson = component!.toJSON() as renderer.ReactTestRendererJSON;
      const flatStyle = StyleSheet.flatten(cardJson.props.style);
      expect(flatStyle.borderLeftWidth).toBe(0);
      expect(cardJson.props.accessibilityLabel).toBe(
        'Note on John 3:16. Sections: Key Idea, Application'
      );
    });

    it('caps top-right section icons at 4 and renders +N badge for 6 filled sections', () => {
      const sixSectionNote: Note = {
        ...baseNote,
        sections: [
          { id: 's1', title: 'S1', icon: 'bulb-outline', color: '#E3A53D', content: 'a'.repeat(50) },
          { id: 's2', title: 'S2', icon: 'help-circle-outline', color: '#5B93C4', content: 'b'.repeat(40) },
          { id: 's3', title: 'S3', icon: 'footsteps-outline', color: '#7BA05B', content: 'c'.repeat(30) },
          { id: 's4', title: 'S4', icon: 'heart-outline', color: '#B4789E', content: 'd'.repeat(20) },
          { id: 's5', title: 'S5', icon: 'flame-outline', color: '#C4664F', content: 'e'.repeat(10) },
          { id: 's6', title: 'S6', icon: 'book-outline', color: '#4B9B94', content: 'f'.repeat(10) },
        ],
      };

      let component: renderer.ReactTestRenderer | undefined;
      renderer.act(() => {
        component = renderer.create(<NoteCard note={sixSectionNote} onPress={jest.fn()} />);
      });

      const root = component!.root;
      const texts = root.findAllByType(Text).map((t) =>
        Array.isArray(t.props.children) ? t.props.children.join('') : t.props.children
      );
      expect(texts).toContain('+2');
      expect(findHostByTestId(root, 'spine-segment-other')).toHaveLength(1);
    });
  });

  describe('RandomReflectionCard spine & icon cap', () => {
    it('renders composition spine and caps >4 icons with +N', () => {
      const sixSectionNote: Note = {
        ...baseNote,
        sections: [
          { id: 's1', title: 'S1', color: '#E3A53D', content: 'a'.repeat(50) },
          { id: 's2', title: 'S2', color: '#5B93C4', content: 'b'.repeat(40) },
          { id: 's3', title: 'S3', color: '#7BA05B', content: 'c'.repeat(30) },
          { id: 's4', title: 'S4', color: '#B4789E', content: 'd'.repeat(20) },
          { id: 's5', title: 'S5', color: '#C4664F', content: 'e'.repeat(10) },
        ],
      };

      let component: renderer.ReactTestRenderer | undefined;
      renderer.act(() => {
        component = renderer.create(
          <RandomReflectionCard note={sixSectionNote} onPress={jest.fn()} onShuffle={jest.fn()} />
        );
      });

      const root = component!.root;
      expect(findHostByTestId(root, 'note-composition-spine')).toHaveLength(1);
      expect(findHostByTestId(root, 'spine-segment-other')).toHaveLength(1);

      const cardJson = component!.toJSON() as renderer.ReactTestRendererJSON;
      expect(StyleSheet.flatten(cardJson.props.style).borderLeftWidth).toBe(0);

      const openTriggers = root.findAll(
        (node) =>
          typeof node.type === 'string' &&
          typeof node.props.accessibilityLabel === 'string' &&
          node.props.accessibilityLabel.includes('Rediscover reflection')
      );
      expect(openTriggers).toHaveLength(1);
      expect(openTriggers[0].props.accessibilityLabel).toContain(
        'Sections: S1, S2, S3, Other sections'
      );

      const texts = root.findAllByType(Text).map((t) =>
        Array.isArray(t.props.children) ? t.props.children.join('') : t.props.children
      );
      expect(texts).toContain('+1');
    });
  });
});
