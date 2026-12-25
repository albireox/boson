/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: useInterlocks.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';
import { useIsCurrent, useKeywords } from 'renderer/hooks';
import { Interlocks, readBits } from './evaluate';
import { PLC_KEYWORDS } from './logic';

/** The state of the interlocks. It is not known if boson is not connected. */
export default function useInterlocks() {
  const keywords = useKeywords(PLC_KEYWORDS);
  const isCurrent = useIsCurrent();

  return React.useMemo(
    () => new Interlocks(readBits(keywords, isCurrent)),
    [keywords, isCurrent]
  );
}
