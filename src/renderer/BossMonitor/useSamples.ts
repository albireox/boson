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
import { addSamples, type Sample, TIME_RANGE } from './data';

function toSample(keyword: Keyword): Sample {
  return {
    id: keyword.id,
    time: keyword.date,
    value: getNumber(keyword) ?? null,
  };
}

/** The values of a keyword, including those received before the window was opened. */
export default function useSamples(name: string) {
  const [samples, add] = React.useReducer(
    (current: Sample[], incoming: Sample[]) =>
      addSamples(current, incoming, Date.now() - TIME_RANGE),
    []
  );

  useKeywordListener([name], (keyword) => add([toSample(keyword)]));

  React.useEffect(() => {
    getKeywordHistory(name)
      .then((history) => add(history.map(toSample)))
      .catch(console.error);
  }, [name]);

  return samples;
}
