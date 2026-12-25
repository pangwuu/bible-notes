import type { Editor } from '@tiptap/core';
import {
  clearActiveEditor,
  getActiveEditor,
  getSectionEditor,
  registerSectionEditor,
  setActiveEditor,
  subscribeActiveEditor,
  subscribeSectionEditors,
} from '../../src/components/richEditor/activeEditor';

const first = { name: 'first' } as unknown as Editor;
const second = { name: 'second' } as unknown as Editor;

describe('active editor', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    setActiveEditor(null);
  });
  afterEach(() => jest.useRealTimers());

  test('moving between sections never reports "nothing focused" in between', () => {
    const seen: Array<Editor | null> = [];
    const unsubscribe = subscribeActiveEditor((editor) => seen.push(editor));

    setActiveEditor(first);
    clearActiveEditor(first);
    setActiveEditor(second);
    jest.runAllTimers();
    expect(seen).toEqual([first, second]);

    unsubscribe();
    setActiveEditor(null);
    expect(seen).toHaveLength(2);
  });

  test('leaving the last section clears it after a moment', () => {
    setActiveEditor(first);
    clearActiveEditor(first);
    expect(getActiveEditor()).toBe(first);
    jest.runAllTimers();
    expect(getActiveEditor()).toBeNull();
  });

  test('a late blur from another section is ignored', () => {
    setActiveEditor(second);
    clearActiveEditor(first);
    jest.runAllTimers();
    expect(getActiveEditor()).toBe(second);
  });
});

describe('section editors', () => {
  test('an old unregister does not remove the editor that replaced it', () => {
    const changed = jest.fn();
    const unsubscribe = subscribeSectionEditors(changed);

    const removeFirst = registerSectionEditor('light', first);
    const removeSecond = registerSectionEditor('light', second);
    removeFirst();
    expect(getSectionEditor('light')).toBe(second);

    removeSecond();
    expect(getSectionEditor('light')).toBeNull();
    expect(changed).toHaveBeenCalledTimes(3);

    unsubscribe();
    registerSectionEditor('light', first)();
    expect(changed).toHaveBeenCalledTimes(3);
  });
});
