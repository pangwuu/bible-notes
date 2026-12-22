/** @jest-environment jsdom */
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import {
  KeyboardFit,
  RichSectionInput,
  SectionFormatBar,
} from '../../src/components/richEditor/RichSectionInput.web';
import { getSectionEditor, setActiveEditor } from '../../src/components/richEditor/activeEditor';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const onChangeText = jest.fn();
const onSelectionChange = jest.fn();
let root: Root;
let host: HTMLDivElement;

const show = (value: string, rowWidth = 800) => {
  jest.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(rowWidth);
  return act(async () =>
    root.render(
      <>
        <div>
          <SectionFormatBar formatKey="light" accentColor="#fff" />
        </div>
        <RichSectionInput
          value={value}
          onChangeText={onChangeText}
          onSelectionChange={onSelectionChange}
          placeholder="Write"
          accentColor="#fff"
          accessibilityLabel="Key Idea"
          minHeight={40}
          formatKey="light"
        />
        <KeyboardFit />
      </>
    )
  );
};

const editor = () => getSectionEditor('light')!;
const box = () => host.querySelector('[aria-label="Key Idea"]')!;
const button = (label: string) => host.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);
const click = (label: string) => act(async () => button(label)!.click());
const selectWord = () => act(async () => void editor().commands.setTextSelection({ from: 1, to: 6 }));

beforeAll(() => {
  // ProseMirror measures the caret, and jsdom has no layout to measure.
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => ({ top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0 }) as DOMRect;
});

beforeEach(() => {
  onChangeText.mockClear();
  onSelectionChange.mockClear();
  host = document.createElement('div');
  host.id = 'root';
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  await act(async () => setActiveEditor(null));
  host.remove();
  jest.restoreAllMocks();
});

describe('RichSectionInput (web)', () => {
  test('shows markdown as formatting and does not report opening as an edit', async () => {
    await show('# Title\n\n**Bold** and [John 3:16]\n\n- one\n- two');
    expect(box().querySelector('h1')?.textContent).toBe('Title');
    expect(box().querySelector('strong')?.textContent).toBe('Bold');
    expect(box().querySelectorAll('li')).toHaveLength(2);
    expect(box().textContent).toContain('[John 3:16]');
    expect(onChangeText).not.toHaveBeenCalled();
  });

  test('typing reports markdown', async () => {
    await show('Grace');
    await act(async () => void editor().commands.insertContentAt(6, ' and [John 3:16]'));
    expect(onChangeText).toHaveBeenLastCalledWith('Grace and [John 3:16]');
  });

  test('takes in a verse tag added from outside and puts the cursor after it', async () => {
    await show('Grace alone');
    await show('Grace [John 3:16] alone');
    expect(box().textContent).toBe('Grace [John 3:16] alone');
    expect(onChangeText).not.toHaveBeenCalled();

    await act(async () => void editor().commands.insertContent('!'));
    expect(onChangeText.mock.calls.at(-1)[0]).toMatch(/^Grace \[John 3:16\] ?! ?alone$/);
  });

  test('reports the cursor as an offset into the markdown, not the visible text', async () => {
    await show('**Bold** end');
    await act(async () => void editor().commands.setTextSelection(9));
    const [start, end] = onSelectionChange.mock.calls.at(-1);
    expect(start).toBe(end);
    expect('**Bold** end'.slice(0, start)).toBe('**Bold** end');
  });
});

describe('SectionFormatBar', () => {
  test.each([
    ['Bold', '**Grace**'],
    ['Italic', '*Grace*'],
    ['Heading', '# Grace'],
    ['Subheading', '## Grace'],
    ['Quote', '> Grace'],
    ['Bulleted list', '- Grace'],
    ['Numbered list', '1. Grace'],
  ])('%s applies and then removes the format', async (label, markdown) => {
    await show('Grace');
    await selectWord();
    await click(label);
    expect(onChangeText).toHaveBeenLastCalledWith(markdown);
    expect(button(label)!.getAttribute('aria-pressed')).toBe('true');

    await click(label);
    expect(onChangeText).toHaveBeenLastCalledWith('Grace');
  });

  test('indents a list item under the one above, and not the first item', async () => {
    await show('- one\n- two');
    await act(async () => void editor().commands.setTextSelection(4));
    expect(button('Increase indent')!.getAttribute('aria-disabled')).toBe('true');
    await click('Increase indent');
    expect(onChangeText).not.toHaveBeenCalled();

    await act(async () => void editor().commands.setTextSelection(editor().state.doc.content.size - 3));
    await click('Increase indent');
    expect(onChangeText.mock.calls.at(-1)[0]).toMatch(/^- one\n\s+- two$/);
    await click('Decrease indent');
    expect(onChangeText).toHaveBeenLastCalledWith('- one\n- two');
  });

  test('on a narrow row, text styles open in a panel that closes after a choice', async () => {
    await show('Grace', 360);
    expect(button('Bold')).toBeNull();
    await selectWord();
    await click('Text style');
    await click('Bold');
    expect(onChangeText).toHaveBeenLastCalledWith('**Grace**');
    expect(button('Bold')).toBeNull();
  });

  test('tapping elsewhere closes the panel', async () => {
    await show('Grace', 360);
    await click('Text style');
    expect(button('Bold')).not.toBeNull();
    await act(async () => void document.body.dispatchEvent(new Event('pointerdown', { bubbles: true })));
    expect(button('Bold')).toBeNull();
  });
});

test('KeyboardFit sizes the app only while a section is focused', async () => {
  jest.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
    cb(0);
    return 1;
  });
  window.scrollTo = jest.fn();
  await show('Grace');
  expect(host.style.height).toBe('');

  await act(async () => setActiveEditor(editor()));
  expect(host.style.height).toBe(`${window.innerHeight}px`);

  await act(async () => setActiveEditor(null));
  expect(host.style.height).toBe('');
});
