import React from 'react';
import { Text } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { SelectedScrollRow, selectedScrollOffset } from '../../src/components/SelectedScrollRow';

const mockScrollTo = jest.fn();
jest.mock('react-native/Libraries/Components/ScrollView/ScrollView', () => {
  const { forwardRef, useImperativeHandle, createElement } = jest.requireActual('react');
  const MockScrollView = forwardRef(({ children, ...props }: any, ref: any) => {
    useImperativeHandle(ref, () => ({ scrollTo: mockScrollTo }));
    return createElement('RCTScrollView', props, children);
  });
  return { __esModule: true, default: MockScrollView };
});

describe('selectedScrollOffset', () => {
  test.each([
    ['already visible', { x: 100, width: 80 }, 0, null],
    ['past the right edge: centred', { x: 500, width: 100 }, 0, 400],
    ['the last option: stops at the end', { x: 900, width: 100 }, 0, 700],
    ['past the left edge', { x: 0, width: 80 }, 300, 0],
    ['wider than the row: shows its start', { x: 400, width: 290 }, 0, 368],
  ])('%s', (_name, item, offset, expected) => {
    expect(selectedScrollOffset(item, offset, 300, 1000)).toBe(expected);
  });

  test('a row that fits, or is not measured yet, does not scroll', () => {
    expect(selectedScrollOffset({ x: 500, width: 100 }, 0, 1000, 900)).toBeNull();
    expect(selectedScrollOffset({ x: 500, width: 100 }, 0, 0, 900)).toBeNull();
  });
});

describe('SelectedScrollRow', () => {
  const names = ['a', 'b', 'c', 'd', 'e', 'f'];
  const WIDTH = 100;
  const row = (selectedKey: string | null) => (
    <SelectedScrollRow selectedKey={selectedKey} testID="row">
      {names.map((n) => (
        <Text key={n}>{n}</Text>
      ))}
    </SelectedScrollRow>
  );
  /** Reports 100px options in a 250px row, as the layout pass would. */
  const layOut = async ({ getByText, getByTestId }: Awaited<ReturnType<typeof render>>) => {
    for (const [i, n] of names.entries()) {
      await fireEvent(getByText(n).parent!, 'layout', { nativeEvent: { layout: { x: i * WIDTH, width: WIDTH } } });
    }
    await fireEvent(getByTestId('row'), 'layout', { nativeEvent: { layout: { width: 250 } } });
    await fireEvent(getByTestId('row'), 'contentSizeChange', names.length * WIDTH, 40);
  };
  beforeEach(() => mockScrollTo.mockClear());

  test('opens on the selected option without animating', async () => {
    await layOut(await render(row('e')));
    expect(mockScrollTo.mock.calls).toEqual([[{ x: 325, animated: false }]]);
  });

  test('stays put when the selected option is already visible or nothing is selected', async () => {
    await layOut(await render(row('b')));
    await layOut(await render(row(null)));
    expect(mockScrollTo).not.toHaveBeenCalled();
  });

  test('animates to a selection made later', async () => {
    const view = await render(row('a'));
    await layOut(view);
    await view.rerender(row('f'));
    expect(mockScrollTo.mock.calls).toEqual([[{ x: 350, animated: true }]]);
  });
});
