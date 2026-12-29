/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-28
 *  @Filename: gfaExposure.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import type { Keyword } from 'renderer/api';
import {
  areCamerasBusy,
  getGfaProgress,
  NO_EXPOSURE,
  updateExposure,
} from './gfaExposure';

interface Options {
  /** In seconds. */
  date?: number;
  image?: number;
  count?: number;
  exposureTime?: number;
  isCopy?: boolean;
}

function state(camera: string, name: string, options: Options = {}): Keyword {
  const { date = 0, image = 1, count = 1, exposureTime = 10 } = options;
  return {
    id: 1,
    date: date * 1000,
    name: 'fliswarm.exposure_state',
    values: [camera, camera, name, 'object', exposureTime, 0, image, count],
    commander: null,
    code: 'i',
    isCopy: options.isCopy,
  };
}

const follow = (...keywords: Keyword[]) =>
  keywords.reduce(updateExposure, NO_EXPOSURE);

/** The progress after some keywords, at a time in seconds. */
const at = (time: number, ...keywords: Keyword[]) =>
  getGfaProgress(follow(...keywords), time * 1000);

describe('the exposures of the guide cameras', () => {
  it('shows the time left', () => {
    const start = state('gfa1n', 'integrating', { date: 5 });
    expect(at(0)).toBeNull();
    expect(at(5, start)).toEqual({
      isReading: false,
      percent: 0,
      label: '10 s',
    });
    expect(at(9, start)).toMatchObject({ percent: 40, label: '6 s' });
    // The clock is only updated periodically.
    expect(at(4, start)).toMatchObject({ percent: 0, label: '10 s' });
    expect(at(20, start)).toMatchObject({ percent: 100, label: '0 s' });
  });

  it('is full during the readout', () => {
    const start = state('gfa1n', 'integrating');
    const reading = state('gfa1n', 'reading');
    const expected = { isReading: true, percent: 100, label: 'Reading' };
    expect(at(10, start, reading)).toEqual(expected);
    expect(at(30, start, reading)).toEqual(expected);
    // The window was opened during the readout.
    expect(at(30, reading)).toEqual(expected);
  });

  it('waits for all the cameras', () => {
    const keywords = [
      state('gfa1n', 'integrating'),
      state('gfa2n', 'integrating', { date: 1 }),
    ];
    // The second one does not restart it.
    expect(at(5, ...keywords)?.percent).toBe(50);
    keywords.push(state('gfa1n', 'reading'));
    expect(at(10, ...keywords)?.isReading).toBe(false);
    keywords.push(state('gfa2n', 'reading'), state('gfa1n', 'done'));
    expect(at(10, ...keywords)?.isReading).toBe(true);
    keywords.push(state('gfa2n', 'done', { image: 0, count: 0 }));
    expect(at(10, ...keywords)).toBeNull();
    keywords.push(state('gfa1n', 'idle', { image: 0, count: 0 }));
    expect(at(10, ...keywords)).toBeNull();
    keywords.push(state('gfa2n', 'integrating', { date: 20 }));
    expect(at(25, ...keywords)?.percent).toBe(50);
  });

  it('finishes if a camera fails', () => {
    const keywords = [
      state('gfa1n', 'integrating'),
      state('gfa2n', 'integrating'),
      state('gfa1n', 'failed'),
    ];
    expect(at(5, ...keywords)?.percent).toBe(50);
    expect(
      at(5, ...keywords, state('gfa2n', 'reading'), state('gfa2n', 'done'))
    ).toBeNull();
  });

  it('does not go back in the stacks', () => {
    const stack = { count: 2 };
    const keywords = [state('gfa1n', 'integrating', stack)];
    expect(at(5, ...keywords)).toMatchObject({
      percent: 25,
      label: '15 s',
    });
    keywords.push(state('gfa1n', 'reading', stack));
    expect(at(11, ...keywords)).toMatchObject({
      percent: 50,
      label: 'Reading',
    });
    keywords.push(
      state('gfa1n', 'integrating', { ...stack, image: 2, date: 12 })
    );
    expect(at(17, ...keywords)).toMatchObject({
      percent: 75,
      label: '5 s',
    });
    keywords.push(state('gfa1n', 'reading', { ...stack, image: 2 }));
    expect(at(23, ...keywords)?.percent).toBe(100);
  });

  it('starts again if the end of the previous one was not received', () => {
    const keywords = [
      state('gfa1n', 'integrating'),
      state('gfa1n', 'reading'),
      state('gfa1n', 'integrating', { date: 20 }),
    ];
    expect(at(25, ...keywords)?.percent).toBe(50);
  });

  it('accepts an exposure time of zero', () => {
    const bias = state('gfa1n', 'integrating', { exposureTime: 0 });
    expect(at(0, bias)).toMatchObject({ percent: 100, label: '0 s' });
  });

  it('knows if the cameras are busy', () => {
    const isBusy = (...keywords: Keyword[]) =>
      areCamerasBusy(follow(...keywords), keywords.at(-1));
    const start = [
      state('gfa1n', 'integrating'),
      state('gfa2n', 'integrating'),
    ];
    const failed = [...start, state('gfa1n', 'failed')];
    const reading = [...failed, state('gfa2n', 'reading')];

    expect(isBusy()).toBe(false);
    expect(isBusy(...start)).toBe(true);
    // The other camera has not finished.
    expect(isBusy(...failed)).toBe(true);
    expect(isBusy(...reading)).toBe(true);
    // After a failure none of them is reported as idle.
    expect(isBusy(...reading, state('gfa2n', 'done'))).toBe(false);
    expect(isBusy(state('fvc1n', 'reading'))).toBe(false);

    const isCopy = true;
    expect(isBusy(state('gfa1n', 'reading', { isCopy }))).toBe(true);
    expect(isBusy(state('gfa1n', 'failed', { isCopy }))).toBe(false);
    expect(isBusy(state('fvc1n', 'reading', { isCopy }))).toBe(false);
  });

  it('ignores other cameras, states, and the copies', () => {
    expect(
      follow(
        state('fvc1n', 'integrating'),
        state('gfa1n', 'post_processing'),
        state('gfa1n', 'reading', { isCopy: true })
      )
    ).toBe(NO_EXPOSURE);
  });
});
