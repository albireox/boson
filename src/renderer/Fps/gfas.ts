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
  offDates?: OffDates;
}

/** The keywords of jaeger with the power of the cameras and their computers. */
export const GFA_POWER_KEYWORDS = ['jaeger.power_gfa', 'jaeger.power_nuc'];

/** When each camera, or its computer, was last reported without power, by its ID. */
export type OffDates = Readonly<Record<number, number>>;

/** Updates the dates with a new value of one of `GFA_POWER_KEYWORDS`. */
export function updateOffDates(dates: OffDates, keyword: Keyword): OffDates {
  // It is not known when the actor sent a copy.
  if (keyword.isCopy) return dates;
  const off = keyword.values.flatMap((_, index) =>
    getBoolean(keyword, index) === false ? [[index + 1, keyword.date]] : []
  );
  return off.length > 0 ? { ...dates, ...Object.fromEntries(off) } : dates;
}

/** The state of a guide camera. */
export function getGfa(id: number, keywords: GfaKeywords, now: number): Gfa {
  const options = {
    power: getBoolean(keywords.power, id - 1),
    computerPower: getBoolean(keywords.computerPower, id - 1),
    offDate: keywords.offDates?.[id],
    limits: BASE_LIMITS,
  };
  return { id, ...getCamera(`gfa${id}`, keywords, options, now) };
}
