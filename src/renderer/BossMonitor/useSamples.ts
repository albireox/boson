/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: useSamples.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';
import { getKeywordHistory, type Keyword } from 'renderer/api';
import { useKeywordListener } from 'renderer/hooks';
import { getNumber } from 'renderer/keywords';
import { addSamples, type Sample } from './data';

function toSample(keyword: Keyword): Sample {
  return {
    id: keyword.id,
    time: keyword.date,
    value: getNumber(keyword) ?? null,
  };
}

/**
 * The values of a keyword in the last `duration` milliseconds, including those received
 * before the window was opened.
 */
export default function useSamples(name: string, duration: number) {
  const [samples, add] = React.useReducer(
    (current: Sample[], incoming: Sample[]) =>
      addSamples(current, incoming, Date.now() - duration),
    []
  );

  useKeywordListener([name], (keyword) => add([toSample(keyword)]));

  // Also if the duration changes, since the older ones have been removed.
  React.useEffect(() => {
    getKeywordHistory(name)
      .then((history) => add(history.map(toSample)))
      .catch(console.error);
  }, [name, duration]);

  return samples;
}
