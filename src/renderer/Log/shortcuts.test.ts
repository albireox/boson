/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-30
 *  @Filename: shortcuts.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import { getTabShortcut } from './shortcuts';

describe('getTabShortcut', () => {
  const get = (key: string, modifiers: string[], isMac = true) =>
    getTabShortcut(
      {
        key,
        ctrlKey: modifiers.includes('ctrl'),
        metaKey: modifiers.includes('meta'),
        shiftKey: modifiers.includes('shift'),
        altKey: modifiers.includes('alt'),
      },
      isMac
    );

  it('uses the modifier of each system', () => {
    expect(get('t', ['meta'])).toBe('new');
    expect(get('w', ['meta'])).toBe('close');
    expect(get('w', ['ctrl'])).toBeNull();
    expect(get('t', ['ctrl'], false)).toBe('new');
    expect(get('w', ['ctrl'], false)).toBe('close');
    expect(get('w', ['meta'], false)).toBeNull();
    // With the caps lock.
    expect(get('W', ['meta'])).toBe('close');
  });

  it('changes the tab in the same way in both systems', () => {
    for (const isMac of [true, false]) {
      expect(get('Tab', ['ctrl'], isMac)).toBe('next');
      expect(get('Tab', ['ctrl', 'shift'], isMac)).toBe('previous');
      expect(get('Tab', [], isMac)).toBeNull();
    }
  });

  it('ignores other keys, such as those of the menu', () => {
    expect(get('w', [])).toBeNull();
    // They open other windows.
    expect(get('w', ['meta', 'alt'])).toBeNull();
    expect(get('t', ['meta', 'shift'])).toBeNull();
    expect(get('k', ['meta'])).toBeNull();
  });
});
