import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
import ResizableSplit from '../../src/components/notes/ResizableSplit';
import {
  NOTES_PANE_MIN_WIDTH,
  RAIL_MIN_WIDTH,
  TOUCH_RESIZE_MIN_WINDOW,
  clampRailWidth,
  defaultRailWidth,
} from '../../src/utils/railWidth';

const WINDOW = 1200;

function split(props: Partial<React.ComponentProps<typeof ResizableSplit>> = {}) {
  return (
    <ResizableSplit
      windowWidth={WINDOW}
      savedWidth={null}
      pointer="mouse"
      onChangeWidth={jest.fn()}
      rail={<Text>rail</Text>}
      {...props}
    >
      <Text>notes</Text>
    </ResizableSplit>
  );
}

describe('rail width limits', () => {
  it('keeps both panes usable', () => {
    expect(clampRailWidth(10, WINDOW)).toBe(RAIL_MIN_WIDTH);
    expect(clampRailWidth(5000, WINDOW)).toBe(WINDOW - NOTES_PANE_MIN_WIDTH);
    expect(clampRailWidth(500, WINDOW)).toBe(500);
  });

  it.each([768, 1024, 1440, 2560])('allows the default width at %ipx', (w) => {
    expect(clampRailWidth(defaultRailWidth(w), w)).toBe(defaultRailWidth(w));
  });
});

describe('ResizableSplit', () => {
  const widthOf = (node: any) => StyleSheet.flatten(node.props.style).width;

  it('has no handle and ignores a saved width when not resizable', async () => {
    const { queryByTestId, getByTestId } = await render(
      split({ pointer: null, savedWidth: 600 })
    );
    expect(queryByTestId('notes-rail-resizer')).toBeNull();
    expect(widthOf(getByTestId('notes-wide-rail'))).toBe(defaultRailWidth(WINDOW));
  });

  it('narrows a saved width to fit a small window without overwriting it', async () => {
    const onChangeWidth = jest.fn();
    const { getByTestId, rerender } = await render(
      split({ savedWidth: 700, windowWidth: 900, onChangeWidth })
    );
    expect(widthOf(getByTestId('notes-wide-rail'))).toBe(900 - NOTES_PANE_MIN_WIDTH);
    await rerender(split({ savedWidth: 700, windowWidth: 1400, onChangeWidth }));
    expect(widthOf(getByTestId('notes-wide-rail'))).toBe(700);
    expect(onChangeWidth).not.toHaveBeenCalled();
  });

  it('follows the pointer and saves once on release', async () => {
    const onChangeWidth = jest.fn();
    const { getByTestId } = await render(split({ savedWidth: 400, onChangeWidth }));
    const fire = (name: string, event: object = {}) =>
      act(async () => {
        await fireEvent(getByTestId('notes-rail-resizer'), name, event);
      });

    await fire('pointerDown', {
      button: 0,
      pointerId: 1,
      clientX: 400,
      currentTarget: { setPointerCapture: jest.fn() },
    });
    await fire('pointerMove', { pointerId: 1, clientX: 450 });
    await fire('pointerMove', { pointerId: 2, clientX: 700 });
    expect(widthOf(getByTestId('notes-wide-rail'))).toBe(450);
    await fire('pointerMove', { pointerId: 1, clientX: 520 });
    expect(widthOf(getByTestId('notes-wide-rail'))).toBe(520);
    expect(onChangeWidth).not.toHaveBeenCalled();

    await fire('lostPointerCapture');
    expect(onChangeWidth.mock.calls).toEqual([[520]]);
  });

  it('resizes from the keyboard', async () => {
    const onChangeWidth = jest.fn();
    const { getByTestId } = await render(split({ savedWidth: 400, onChangeWidth }));
    const handle = getByTestId('notes-rail-resizer');
    const press = (key: string) =>
      act(async () => {
        await fireEvent(handle, 'keyDown', { key, preventDefault: jest.fn() });
      });
    await press('ArrowRight');
    await press('Home');
    await press('Tab');
    expect(onChangeWidth.mock.calls).toEqual([[424], [RAIL_MIN_WIDTH]]);
  });

  it('resets on a double tap but not on a single one, even if the finger wobbles', async () => {
    const onChangeWidth = jest.fn();
    const { getByTestId } = await render(
      split({ savedWidth: 400, onChangeWidth, pointer: 'touch' })
    );
    const handle = getByTestId('notes-rail-resizer');
    const tap = () =>
      act(async () => {
        await fireEvent(handle, 'pointerDown', {
          button: 0,
          pointerId: 1,
          clientX: 400,
          currentTarget: { setPointerCapture: jest.fn() },
        });
        await fireEvent(handle, 'pointerMove', { pointerId: 1, clientX: 402 });
        await fireEvent(handle, 'lostPointerCapture', {});
      });
    await tap();
    expect(onChangeWidth).not.toHaveBeenCalled();
    await tap();
    expect(onChangeWidth.mock.calls).toEqual([[null]]);
  });

  it('offers touch resizing only when the window has room, with a finger-sized handle', async () => {
    const { queryByTestId, getByTestId, rerender } = await render(
      split({ pointer: 'touch', windowWidth: TOUCH_RESIZE_MIN_WINDOW - 1 })
    );
    expect(queryByTestId('notes-rail-resizer')).toBeNull();
    await rerender(split({ pointer: 'touch', windowWidth: TOUCH_RESIZE_MIN_WINDOW }));
    expect(widthOf(getByTestId('notes-rail-resizer'))).toBeGreaterThanOrEqual(44);
  });
});
