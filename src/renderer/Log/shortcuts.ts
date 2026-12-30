/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-30
 *  @Filename: shortcuts.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

export type TabShortcut = 'new' | 'close' | 'next' | 'previous';

type Keys = Pick<
  KeyboardEvent,
  'key' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey'
>;

/** What some keys do with the tabs of the window, or `null` if nothing. */
export function getTabShortcut(keys: Keys, isMac: boolean): TabShortcut | null {
  const { key, ctrlKey, metaKey, shiftKey, altKey } = keys;
  if (altKey) return null;

  if (key === 'Tab' && ctrlKey && !metaKey) {
    return shiftKey ? 'previous' : 'next';
  }

  const isCommand = isMac ? metaKey && !ctrlKey : ctrlKey && !metaKey;
  if (!isCommand || shiftKey) return null;
  switch (key.toLowerCase()) {
    case 't':
      return 'new';
    case 'w':
      return 'close';
    default:
      return null;
  }
}
