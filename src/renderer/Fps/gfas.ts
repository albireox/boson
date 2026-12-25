/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: gfas.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Keyword } from 'renderer/api';
import { getBoolean } from 'renderer/keywords';
import { type Camera, type CameraKeywords, getCamera } from './cameras';

/** The limits of the alerts of jaeger, in `etc/jaeger_APO.yml` and `jaeger_LCO.yml`. */
const BASE_LIMITS = { warning: 30, error: 35 };

export interface Gfa extends Camera {
  id: number;
}

export interface GfaKeywords extends CameraKeywords {
  /** `jaeger.power_gfa` and `jaeger.power_nuc`. */
  power?: Keyword;
  computerPower?: Keyword;
}

/** The state of a guide camera. */
export function getGfa(id: number, keywords: GfaKeywords, now: number): Gfa {
  const options = {
    power: getBoolean(keywords.power, id - 1),
    computerPower: getBoolean(keywords.computerPower, id - 1),
    limits: BASE_LIMITS,
  };
  return { id, ...getCamera(`gfa${id}`, keywords, options, now) };
}
