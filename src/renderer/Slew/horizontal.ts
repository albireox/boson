/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: horizontal.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// The position in the sky of a target, only to show it before slewing. The nutation, the
// aberration, and the refraction are not included, so it is only good to some hundredths
// of a degree. The TCC does its own calculations.

import {
  APO_LATITUDE,
  atan2d,
  cosd,
  hourAngle,
  julianDay,
  LCO_LATITUDE,
  lmst,
  LONGITUDES,
  sind,
  wrapCentred,
  wrapPos,
} from 'renderer/tcc';
import type { SystemName } from './systems';

/** Two angles in degrees, such as the right ascension and the declination. */
export type Position = [number, number];

export interface Horizontal {
  /** From the south to the east, as in the TCC. */
  az: number;
  alt: number;
  /** Not known at the pole. */
  hourAngle: number | undefined;
}

const asind = (value: number) =>
  (Math.asin(Math.max(-1, Math.min(1, value))) * 180) / Math.PI;

/** The angles of the precession between J2000 and a date (IAU 1976), in degrees. */
function getPrecession(year: number) {
  const t = (year - 2000) / 100;
  return {
    zeta: (2306.2181 * t + 0.30188 * t ** 2 + 0.017998 * t ** 3) / 3600,
    z: (2306.2181 * t + 1.09468 * t ** 2 + 0.018203 * t ** 3) / 3600,
    theta: (2004.3109 * t - 0.42665 * t ** 2 - 0.041833 * t ** 3) / 3600,
  };
}

function rotateAxis(
  [longitude, latitude]: Position,
  theta: number
): [number, number] {
  const a = cosd(latitude) * sind(longitude);
  const b =
    cosd(theta) * cosd(latitude) * cosd(longitude) -
    sind(theta) * sind(latitude);
  const c =
    sind(theta) * cosd(latitude) * cosd(longitude) +
    cosd(theta) * sind(latitude);
  return [atan2d(a, b), asind(c)];
}

function fromJ2000([ra, dec]: Position, year: number): Position {
  const { zeta, z, theta } = getPrecession(year);
  const [longitude, latitude] = rotateAxis([ra + zeta, dec], theta);
  return [wrapPos(longitude + z), latitude];
}

function toJ2000([ra, dec]: Position, year: number): Position {
  const { zeta, z, theta } = getPrecession(year);
  const [longitude, latitude] = rotateAxis([ra - z, dec], -theta);
  return [wrapPos(longitude - zeta), latitude];
}

/** The pole of the galaxy, and the longitude of the north celestial pole. */
const POLE: Position = [192.85948, 27.12825];
const NORTH_LONGITUDE = 122.93192;

function fromGalactic([l, b]: Position): Position {
  const longitude = NORTH_LONGITUDE - l;
  const dec = asind(
    sind(POLE[1]) * sind(b) + cosd(POLE[1]) * cosd(b) * cosd(longitude)
  );
  const ra = atan2d(
    cosd(b) * sind(longitude),
    cosd(POLE[1]) * sind(b) - sind(POLE[1]) * cosd(b) * cosd(longitude)
  );
  return [wrapPos(POLE[0] + ra), dec];
}

function fromHourAngle(ha: number, dec: number, latitude: number): Horizontal {
  // The inverse of `hourAngle`.
  const x = cosd(dec) * cosd(ha);
  const y = -cosd(dec) * sind(ha);
  const z = sind(dec);
  return {
    az: wrapPos(atan2d(y, sind(latitude) * x - cosd(latitude) * z)),
    alt: asind(cosd(latitude) * x + sind(latitude) * z),
    hourAngle: wrapCentred(ha),
  };
}

export function getHorizontal(
  system: SystemName,
  position: Position,
  /** The equinox, for the systems that have one. */
  equinox: number,
  observatory: string,
  unixSeconds: number
): Horizontal {
  const isLco = observatory === 'LCO';
  const latitude = isLco ? LCO_LATITUDE : APO_LATITUDE;
  const longitude = isLco ? LONGITUDES.LCO : LONGITUDES.APO;

  if (['topocentric', 'observed', 'mount'].includes(system)) {
    const [az, alt] = position;
    const ha = hourAngle(az, alt, latitude);
    return { az, alt, hourAngle: Number.isFinite(ha) ? ha : undefined };
  }
  if (system === 'ha') return fromHourAngle(...position, latitude);

  let apparent = position;
  if (system !== 'geocentric') {
    const mean =
      system === 'galactic'
        ? fromGalactic(position)
        : system === 'icrs'
          ? position
          : // The difference between FK4 and FK5 is about one arcsecond.
            toJ2000(position, equinox);
    const now = 2000 + (julianDay(unixSeconds) - 2451545) / 365.25;
    apparent = fromJ2000(mean, now);
  }
  const [ra, dec] = apparent;
  return fromHourAngle(lmst(unixSeconds, longitude) - ra, dec, latitude);
}
