/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: useTCCKeywords.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Keyword } from 'renderer/api';
import { getTCCKeyword } from 'renderer/keywords';
import { useKeywords } from './useKeywords';
import useObservatory from './useObservatory';

/**
 * Like `useKeywords`, but at LCO the keywords of `tcc` are those of `lcotcc`. They are
 * returned with the name in `tcc`, so that the windows do not depend on the observatory.
 */
export function useTCCKeywords<Name extends string>(
  names: readonly Name[]
): Record<Name, Keyword | undefined> {
  const observatory = useObservatory();
  const keywords = useKeywords(
    names.map((name) => getTCCKeyword(name, observatory))
  );

  return Object.fromEntries(
    names.map((name) => [name, keywords[getTCCKeyword(name, observatory)]])
  ) as Record<Name, Keyword | undefined>;
}
