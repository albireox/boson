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
    return toText(keyword.values[0]).toLowerCase() === 'stopping'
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

/** How far the exposure has gone, and the time that it needs to finish, in seconds. */
export function getExposureProgress(
  read: UtrState['read'],
  readTime: number,
  /** The time since the current read started, if it is reading. */
  elapsed: number
) {
  if (!read || read.nReads <= 0) return { percent: 0, remaining: 0 };

  const isReading = read.state.toLowerCase() === 'reading';
  const progress = isReading && readTime > 0 ? elapsed / readTime : 0;
  const done = isReading ? read.readNum - 1 + progress : read.readNum;
  const left = Math.max(0, read.nReads - done);
  return {
    percent: Math.max(0, Math.min(100, (done / read.nReads) * 100)),
    remaining: left * Math.max(0, readTime),
  };
}

/** `m:ss` */
export function formatDuration(seconds: number) {
  const total = Math.ceil(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}
