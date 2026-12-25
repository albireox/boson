/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: fvc.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Tone } from 'renderer/components/tones';
import { getBoolean, getNumber, getString } from 'renderer/keywords';
import {
  type Camera,
  type CameraKeywords,
  findCamera,
  getCamera,
} from './cameras';
import type { Keywords } from './ieb';

/** The name of its computer in fliswarm, at both observatories. */
const NAME = 'fvc';

/** fliswarm checks the computers every five minutes. See `actor.py` in fliswarm. */
const MAX_NODE_AGE = 12 * 60 * 1000;

/**
 * The keywords of jaeger with the values of the IEB of the FVC, which is not the one of the
 * FPS. They are only sent by `jaeger fvc status`, and not by `jaeger status`.
 */
export const FVC_KEYWORDS = [
  'jaeger.fvc_temperature',
  'jaeger.fvc_power_camera',
  'jaeger.fvc_power_nuc',
];

/** See `etc/fvc.yaml` in jaeger, which does not say what the last two measure. */
export const FVC_SENSORS = [
  { name: 'RTD1', label: 'IEB' },
  { name: 'RTD2', label: 'RTD2' },
  { name: 'RTD3', label: 'RTD3' },
] as const;

export interface Fvc extends Camera {
  /** In seconds, while it is exposing. */
  exposureTime?: number;
  /** Whether the computer replies, and its software. */
  computer: { text: string; tone: Tone };
}

function getComputer(
  nodes: CameraKeywords['nodes'],
  power: boolean | undefined,
  now: number
): Fvc['computer'] {
  const node = findCamera(nodes, NAME);
  if (!node || now - node.date >= MAX_NODE_AGE) {
    return power === false
      ? { text: 'Off', tone: 'off' }
      : { text: 'Unknown', tone: 'unknown' };
  }
  // The name, two addresses, and whether the computer and Docker reply. See `node.py`.
  const [ping, docker] = [getBoolean(node, 3), getBoolean(node, 4)];
  if (ping === undefined) return { text: 'Unknown', tone: 'unknown' };
  if (!ping) {
    return power === false
      ? { text: 'Off', tone: 'off' }
      : { text: 'Not responding', tone: 'error' };
  }
  return docker === false
    ? { text: 'Docker not responding', tone: 'error' }
    : { text: 'Connected', tone: 'success' };
}

/**
 * The state of the FVC. `current` has the keywords of jaeger with a reliable value. There
 * are no alerts for its temperatures, so they do not have limits.
 */
export function getFvc(
  keywords: CameraKeywords,
  current: Keywords,
  now: number
): Fvc {
  const power = getBoolean(current['jaeger.fvc_power_camera']);
  const computerPower = getBoolean(current['jaeger.fvc_power_nuc']);
  const camera = getCamera(NAME, keywords, { power, computerPower }, now);

  // `<computer>,<camera>,<state>,<type>,<remaining>,<time>,...`. See `expose.py` in basecam.
  const exposure = findCamera(keywords.exposures, NAME);
  const isExposing =
    camera.tone === 'info' && getString(exposure, 2) === 'integrating';

  return {
    ...camera,
    exposureTime: isExposing ? getNumber(exposure, 5) : undefined,
    computer: getComputer(keywords.nodes, computerPower, now),
  };
}
