/**
 * Unit tests verifying NoteCard preview snippet generation and bug fix:
 * 1. Blank Swedish template does not leak '### Key Idea(s)' / '### Application(s)'
 * 2. UTF-16 surrogate pairs in emojis (💡, 🏹) are matched cleanly without truncation
 * 3. Blank notes render 'No reflection written yet'
 * 4. Dynamic sections extract the first non-empty section as snippet
 */

import React from 'react';
import { StyleSheet } from 'react-native';
import { act, render } from '@testing-library/react-native';
import { PREFERENCES, resetPreferences, setPreference } from '../../src/state/preferences';
import NoteCard from '../../src/components/NoteCard';
import { assembleSwedishMarkdown, Note } from '../../src/types/note';

jest.mock('@expo/vector-icons', () => ({
  Ionicons: () => null,
  MaterialCommunityIcons: () => null,
}));

const textOf = async (note: Note) => {
  const screen = await render(<NoteCard note={note} onPress={jest.fn()} />);
  return screen
    .getAllByText(/./)
    .map((element) => [element.props.children].flat().join(''))
    .join(' ');
};

describe('NoteCard Snippet Cleaning & Bug Fix', () => {
  const baseNote: Note = {
    id: 'test_note_1',
    userId: 'user_1',
    user_id: 'user_1',
    passage: {
      display: 'John 3:16',
      books: ['John'],
      segments: [
        { book: 'John', startChapter: 3, startVerse: 16, endChapter: 3, endVerse: 16 },
      ],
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

  it('renders "No reflection written yet" when note.content contains the blank Swedish template markdown', async () => {
    const blankTemplateNote: Note = {
      ...baseNote,
      content: assembleSwedishMarkdown('', '', ''),
    };

    const text = await textOf(blankTemplateNote);

    expect(text).toContain('No reflection written yet');
    expect(text).not.toContain('Key Idea');
    expect(text).not.toContain('Application');
    expect(text).not.toContain('Question');
    expect(text).not.toContain('###');
  });

  it('renders "No reflection written yet" when note has dynamic sections that are all empty', async () => {
    const emptyDynamicNote: Note = {
      ...baseNote,
      templateId: 'soap',
      templateName: 'SOAP Study',
      sections: [
        { id: 'scripture', title: 'Scripture', content: '' },
        { id: 'observation', title: 'Observation', content: '   \n  ' },
        { id: 'application', title: 'Application', content: '' },
        { id: 'prayer', title: 'Prayer', content: '' },
      ],
    };

    const text = await textOf(emptyDynamicNote);

    expect(text).toContain('No reflection written yet');
    expect(text).not.toContain('Observation');
  });

  it('extracts reflection snippet from the first non-empty dynamic section', async () => {
    const dynamicNote: Note = {
      ...baseNote,
      templateId: 'soap',
      templateName: 'SOAP Study',
      sections: [
        { id: 'scripture', title: 'Scripture', content: '' },
        { id: 'observation', title: 'Observation', content: 'God so loved the world that He gave His Son.' },
        { id: 'application', title: 'Application', content: 'Believe and trust Him daily.' },
        { id: 'prayer', title: 'Prayer', content: 'Thank You Lord.' },
      ],
    };

    const text = await textOf(dynamicNote);

    expect(text).toContain('God so loved the world that He gave His Son.');
    expect(text).not.toContain('No reflection written yet');
  });

  it('cleans markdown headers from reflection snippet if user wrote headers inside section content', async () => {
    const noteWithHeaderInContent: Note = {
      ...baseNote,
      sections: [
        {
          id: 'notes',
          title: 'Notes',
          content: '### My Subheading\nThis is the real text of the note.',
        },
      ],
    };

    const text = await textOf(noteWithHeaderInContent);

    expect(text).toContain('This is the real text of the note.');
    expect(text).not.toContain('###');
  });

  it('strips verse tags and links from reflection snippets', async () => {
    const noteWithVerseTags: Note = {
      ...baseNote,
      sections: [
        {
          id: 'light',
          title: 'Key Idea',
          content: 'Important observation [Matt 1:1, 3] [v. 5] and [⚓ Rom 8:28](verse:Romans:8:28) for our lives.',
        },
      ],
    };

    const text = await textOf(noteWithVerseTags);

    expect(text).toContain('Important observation and for our lives.');
    expect(text).not.toContain('[Matt 1:1, 3]');
    expect(text).not.toContain('[v. 5]');
    expect(text).not.toContain('verse:Romans:8:28');
  });

  it('shows the preview in the chosen note font', async () => {
    const screen = await render(
      <NoteCard
        note={{ ...baseNote, sections: [{ id: 'light', title: 'Key Idea', content: 'Some words' }] }}
        onPress={jest.fn()}
      />
    );
    const font = () => StyleSheet.flatten(screen.getByText('Some words').props.style).fontFamily;
    expect(font()).toBe('SourceSerifPro');
    await act(async () => setPreference(PREFERENCES.readingFont, 'sans'));
    expect(font()).toBe('System');
    await act(async () => resetPreferences());
  });
});
