/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: sweep.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// The steps of the focus sweep. From boson-scripts, but for both observatories.

import type { ScriptContext } from 'boson-script';
import { getSecFocusKeyword } from 'renderer/FocusPlot/focus';
import {
  getBestFocus,
  getFwhm,
  getMedian,
  getMixedOrder,
  getPositions,
  type Point,
} from './fit';

export const GUIDER_STATUS = 'cherno.guider_status';
/** Only sent if the field has been solved. */
export const FOCUS_DATA = 'cherno.focus_data';
export const RUNNING_MACROS = 'hal.running_macros';

/** The largest change from the initial focus, in microns. */
const MAX_CHANGE = 1000;

/** How long to wait for a keyword after the command that sends it, and how often to check. */
const TIMEOUT = 5000;
const INTERVAL = 250;

export interface SweepOptions {
  /** Centre of the sweep, in microns from the initial focus. */
  offset: number;
  points: number;
  /** In microns. */
  step: number;
  /** In seconds. */
  exposureTime: number;
  exposures: number;
  /** 1 to mix the order of the positions, and 0 to go from the lowest to the highest. */
  mixed: number;
  /** 1 to go to the best focus at the end, and 0 to go back to the initial one. */
  useBest: number;
}

/** The actor that moves the secondary mirror. */
function getTcc(observatory: string) {
  return getSecFocusKeyword(observatory).split('.')[0];
}

/** Whether the guider is idle, or `undefined` if it is not known. */
export function isGuiderIdle([value]: readonly unknown[]) {
  // It is a hexadecimal number. See `GuiderStatus` in cherno.
  const bits = value === undefined || value === '' ? NaN : Number(value);
  return Number.isFinite(bits) ? (bits & 1) === 1 : undefined;
}

export function getFocus([value]: readonly unknown[]) {
  const focus = value === undefined || value === '' ? NaN : Number(value);
  return Number.isFinite(focus) ? focus : undefined;
}

/** Waits until something is known. Returns `undefined` if it does not happen in time. */
async function waitFor<Type>(
  { sleep }: ScriptContext,
  getValue: () => Type | undefined
) {
  for (let time = 0; time < TIMEOUT; time += INTERVAL) {
    const value = getValue();
    if (value !== undefined) return value;
    await sleep(INTERVAL);
  }
  return getValue();
}

/** Fails if something is using the guider or the telescope. Returns the current focus. */
async function prepare(context: ScriptContext, observatory: string) {
  const { send, sleep, keyword } = context;
  const secFocus = getSecFocusKeyword(observatory);
  await send('hal status');
  await send('cherno status');
  await send(`${getTcc(observatory)} show focus`);

  // Do not use the values from before the commands.
  await sleep(1000);
  // Without macros the list is empty, as if it were not known, but HAL has just replied.
  const macros = keyword(RUNNING_MACROS).filter(Boolean);
  if (macros.length > 0) throw new Error(`HAL is running ${macros.join(', ')}`);

  const isIdle = await waitFor(context, () =>
    isGuiderIdle(keyword(GUIDER_STATUS))
  );
  if (isIdle === undefined)
    throw new Error('The state of the guider is not known');
  if (!isIdle)
    throw new Error('The guider is running. Stop it before the sweep');

  const focus = await waitFor(context, () => getFocus(keyword(secFocus)));
  if (focus === undefined) throw new Error('The focus is not known');
  return focus;
}

/** Exposes once. Returns the FWHM, or `undefined` if it could not be measured. */
async function measure(context: ScriptContext, exposureTime: number) {
  const { send, keyword } = context;
  const [previous] = keyword(FOCUS_DATA);
  // It must be written like this: without --no-apply it would move the telescope.
  await send(`cherno acquire --no-apply --exposure-time ${exposureTime}`);

  // The first value is the exposure number.
  const data = await waitFor(context, () => {
    const values = keyword(FOCUS_DATA);
    return values.length > 0 && values[0] !== previous ? values : undefined;
  });
  return data && getFwhm(data);
}

export default async function runSweep(
  context: ScriptContext,
  observatory: string,
  options: SweepOptions
) {
  const { send, log } = context;
  const { offset, points, step, exposureTime, exposures, mixed, useBest } =
    options;
  // It replaces the previous focus at both observatories, and is done when the mirror has
  // moved. See `setFocus.py` in tcc and lcoTCC.
  const setFocus = (focus: number) =>
    send(`${getTcc(observatory)} set focus=${focus.toFixed(1)}`);

  const initial = await prepare(context, observatory);
  const sorted = getPositions(initial + offset, points, step);
  const positions = mixed === 1 ? getMixedOrder(sorted) : sorted;
  if (positions.some((focus) => Math.abs(focus - initial) > MAX_CHANGE)) {
    throw new Error(
      `The sweep goes more than ${MAX_CHANGE} µm from the initial focus`
    );
  }
  log(`The initial focus is ${initial.toFixed(1)} µm`);
  if (mixed === 1) log('The positions are in mixed order');
  log(
    'If the script is stopped the focus stays where it is, and has to be set by hand'
  );

  const measured: Point[] = [];
  for (const [index, focus] of positions.entries()) {
    log(`Position ${index + 1} of ${points}: ${focus.toFixed(1)} µm`);
    // If it fails it is not known where the mirror is, so do not move it again.
    await setFocus(focus);

    const fwhms: number[] = [];
    for (let exposure = 0; exposure < exposures; exposure += 1) {
      try {
        const fwhm = await measure(context, exposureTime);
        if (fwhm !== undefined) fwhms.push(fwhm);
        else log('No FWHM: the guider did not solve the field');
      } catch (error) {
        // This also fails, without sending anything, if the script has been stopped.
        log('The exposure failed. Going back to the initial focus');
        await setFocus(initial);
        throw error;
      }
    }

    const fwhm = getMedian(fwhms);
    if (fwhm === undefined) continue;
    measured.push({ focus, fwhm });
    log(`FWHM ${fwhm.toFixed(2)} arcsec at ${focus.toFixed(1)} µm`);
  }

  let best: Point;
  try {
    best = getBestFocus(measured);
  } catch (error) {
    log('There is no best focus. Going back to the initial one');
    await setFocus(initial);
    throw error;
  }
  log(
    `Best focus ${best.focus.toFixed(1)} µm, with a FWHM of ${best.fwhm.toFixed(2)} arcsec`
  );
  log(
    useBest === 1
      ? 'Going to the best focus'
      : 'Going back to the initial focus'
  );
  await setFocus(useBest === 1 ? best.focus : initial);
}
