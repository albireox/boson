/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: useKeywords.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';
import { type Keyword, keywords } from 'renderer/api';

/**
 * The last values of some keywords, `<actor>.<keyword>`. The component is rendered again
 * when any of them changes. Undefined if the keyword is not known yet.
 */
export function useKeywords<Name extends string>(
  names: readonly Name[]
): Record<Name, Keyword | undefined> {
  // The array is usually a new one each time, but with the same names.
  const key = names.join(' ');

  const [subscribe, getSnapshot] = React.useMemo(() => {
    const fixedNames = key === '' ? [] : (key.split(' ') as Name[]);
    let last: Record<string, Keyword | undefined> | null = null;

    return [
      (listener: () => void) => keywords.subscribe(fixedNames, listener),
      () => {
        // It must be the same object if nothing has changed.
        const previous = last;
        if (
          !previous ||
          fixedNames.some((name) => previous[name] !== keywords.get(name))
        ) {
          last = Object.fromEntries(
            fixedNames.map((name) => [name, keywords.get(name)])
          );
        }
        return last as Record<Name, Keyword | undefined>;
      },
    ];
  }, [key]);

  return React.useSyncExternalStore(subscribe, getSnapshot);
}

/** The last value of a keyword. See `useKeywords`. */
export function useKeyword(name: string): Keyword | undefined {
  return useKeywords([name])[name];
}

/**
 * Calls the handler with the current value of each keyword and then with every new
 * value. Use it when the previous values also matter, since `useKeywords` can miss some
 * if several arrive at the same time.
 */
export function useKeywordListener(
  names: readonly string[],
  handler: (keyword: Keyword) => void
) {
  const key = names.join(' ');
  const onKeyword = React.useEffectEvent(handler);

  React.useEffect(
    () => keywords.listen(key.split(' '), (keyword) => onKeyword(keyword)),
    [key]
  );
}
