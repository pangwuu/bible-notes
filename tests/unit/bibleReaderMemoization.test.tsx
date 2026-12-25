/**
 * Automated Unit Test Suite for BibleReader Prop Memoization & Render Stability
 * Verifies that the BibleReader component is wrapped in React.memo.
 */

import React from 'react';

jest.mock('@expo/vector-icons', () => ({
  Ionicons: () => null,
}));

import BibleReader, { BibleReader as NamedBibleReader } from '../../src/components/bibleReader/BibleReader';

describe('BibleReader Render Stability & Memoization', () => {

  test('BibleReader is wrapped with React.memo for both default and named exports', () => {
    expect(BibleReader).toBeDefined();
    expect(NamedBibleReader).toBeDefined();
    // React.memo creates an object with $$typeof Symbol(react.memo)
    expect((BibleReader as any).$$typeof).toBe(Symbol.for('react.memo'));
    expect((NamedBibleReader as any).$$typeof).toBe(Symbol.for('react.memo'));
  });
});
