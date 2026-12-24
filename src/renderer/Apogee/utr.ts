/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: utr.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// The reads of the exposure that is running.

import type { Keyword } from 'renderer/api';
import { toNumber, toText } from './values';

export interface UtrState {
  /** The highest read seen in this exposure. */
  currentRead: number;
  read: {
    state: string;
    readNum: number;
    nReads: number;
    keyword: Keyword;
  } | null;
}

export const initialUtrState: UtrState = { currentRead: -1, read: null };

/** Takes each value of `apogee.exposureState` and `apogee.utrReadState`. */
export function utrReducer(state: UtrState, keyword: Keyword): UtrState {
  if (keyword.name === 'apogee.exposureState') {
    return keyword.values[0] === 'Stopping'
      ? state
      : { ...state, currentRead: -1 };
  }

  const values = keyword.values;
  if ([0, 1, 2, 3].some((index) => values[index] == null)) {
    return { ...state, read: null };
  }

  const readNum = toNumber(values[2]);
  const nReads = toNumber(values[3]);
  // Messages from an older read can arrive after those of a newer one.
  if (readNum === null || nReads === null || readNum < state.currentRead) {
    return state;
  }

  return {
    currentRead: readNum,
    read: { state: toText(values[1]), readNum, nReads, keyword },
  };
}
