/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-26
 *  @Filename: focus.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import {
  DEFAULT_INCREMENT,
  getMoveFocusCommand,
  getSetFocusCommand,
  INCREMENTS,
} from './focus';

describe('focus commands', () => {
  it('sets a new focus', () => {
    expect(getSetFocusCommand('325')).toBe('tcc set focus=325');
    expect(getSetFocusCommand(' -12.50 ')).toBe('tcc set focus=-12.5');
    expect(getSetFocusCommand('+.5')).toBe('tcc set focus=0.5');
    expect(getSetFocusCommand('0')).toBe('tcc set focus=0');
  });

  it('does not use an exponent or a negative zero', () => {
    expect(getSetFocusCommand('0.0000001')).toBe('tcc set focus=0');
    expect(getSetFocusCommand('-0')).toBe('tcc set focus=0');
  });

  // Without a value the command would only update the collimation.
  it.each(['', ' ', '-', '1,000', '1e3', '10/incremental', 'nan'])(
    'does not create a command from "%s"',
    (text) => expect(getSetFocusCommand(text)).toBeUndefined()
  );

  it('moves the focus in both directions', () => {
    expect(getMoveFocusCommand(50)).toBe('tcc set focus=50/incremental');
    expect(getMoveFocusCommand(-25)).toBe('tcc set focus=-25/incremental');
    expect(INCREMENTS).toContain(DEFAULT_INCREMENT);
  });
});
