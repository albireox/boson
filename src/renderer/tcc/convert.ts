/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: convert.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// Conversions of coordinates and times. Angles are in degrees.

const RAD_PER_DEG = Math.PI / 180;
const DEG_PER_RAD = 1 / RAD_PER_DEG;

/** Latitude of the telescopes. The one of LCO is from lcoTCC. */
export const APO_LATITUDE = 32.780361;

export const LCO_LATITUDE = -29.0146;

/** Longitudes used for the sidereal time. */
export const LONGITUDES = { APO: -105.820278, LCO: -70.69208 };

export const TAI_MINUS_UTC = 37;

export const sind = (angle: number) => Math.sin(angle * RAD_PER_DEG);
export const cosd = (angle: number) => Math.cos(angle * RAD_PER_DEG);
export const atan2d = (y: number, x: number) => Math.atan2(y, x) * DEG_PER_RAD;

/** Wraps an angle into [0, 360). */
export const wrapPos = (angle: number) => ((angle % 360) + 360) % 360;

/** Wraps an angle into (-180, 180]. */
export function wrapCentred(angle: number) {
  const wrapped = wrapPos(angle);
  return wrapped > 180 ? wrapped - 360 : wrapped;
}

/**
 * `uu:mm:ss`, from hours or degrees. Rounds before separating the units, so that there are
 * never 60 seconds.
 */
export function toSexagesimal(value: number, decimals: number) {
  const scale = 10 ** decimals;
  const total = Math.round(Math.abs(value) * 3600 * scale);
  const units = Math.floor(total / (3600 * scale));
  const minutes = Math.floor(total / (60 * scale)) % 60;
  const seconds = ((total % (60 * scale)) / scale).toFixed(decimals);

  const sign = value < 0 && total > 0 ? '-' : '';
  const pad = (item: number) => item.toString().padStart(2, '0');
  const width = decimals > 0 ? decimals + 3 : 2;
  return `${sign}${pad(units)}:${pad(minutes)}:${seconds.padStart(width, '0')}`;
}

/** `dd:mm:ss.ss` */
export const toDms = (degrees: number) => toSexagesimal(degrees, 2);

/** `hh:mm:ss.ss` */
export const toHms = (degrees: number) => toSexagesimal(degrees / 15, 2);

/** `hh:mm:ss` */
export const toShortHms = (degrees: number) => toSexagesimal(degrees / 15, 0);

export function airmass(altitude: number) {
  const secM1 = 1 / sind(Math.max(3, altitude)) - 1;
  return 1 + secM1 * (0.9981833 - secM1 * (0.002875 + 0.0008083 * secM1));
}

/** The hour angle, or NaN at the pole. */
export function hourAngle(az: number, alt: number, latitude: number) {
  const x = cosd(alt) * cosd(az);
  const y = cosd(alt) * sind(az);
  const z = sind(alt);

  const haX = sind(latitude) * x + cosd(latitude) * z;
  const haZ = -cosd(latitude) * x + sind(latitude) * z;

  const equatorial = haX * haX + y * y;
  if (equatorial < 1e-14) return NaN;

  let angle = atan2d(y, haX);
  if (equatorial + haZ * haZ < 1e-14) return NaN;
  if (angle < 0) angle += 360;
  return wrapCentred(-angle);
}

export function rotate(x: number, y: number, angle: number) {
  return {
    x: x * cosd(angle) - y * sind(angle),
    y: x * sind(angle) + y * cosd(angle),
  };
}

export const julianDay = (unixSeconds: number) =>
  unixSeconds / 86400 + 2440587.5;

/** TAI as MJD seconds. */
const taiSeconds = (unixSeconds: number) =>
  (julianDay(unixSeconds) - 2400000.5) * 86400 + TAI_MINUS_UTC;

/** `YYYY-MM-DD HH:MM:SS` */
export const toUtc = (unixSeconds: number) =>
  new Date(unixSeconds * 1000).toISOString().slice(0, 19).replace('T', ' ');

/** `YYYY-MM-DD HH:MM:SS` in TAI. */
export const toTai = (unixSeconds: number) =>
  toUtc(taiSeconds(unixSeconds) - 40587 * 86400);

/** The SDSS date, which changes during the day. The offsets are those of `sdsstools`. */
export const toSjd = (unixSeconds: number, observatory: string) =>
  Math.trunc(
    taiSeconds(unixSeconds) / 86400 + (observatory === 'LCO' ? 0.4 : 0.3)
  );

/** Local mean sidereal time, in degrees. */
export function lmst(unixSeconds: number, longitude: number) {
  const jd = julianDay(unixSeconds);
  const jd0 = Math.trunc(jd - 0.5) + 0.5;
  const hours = (jd - jd0) * 24;
  const days0 = jd0 - 2451545;
  const centuries = (jd - 2451545) / 36525;
  const gmst =
    6.697374558 +
    0.06570982441908 * days0 +
    1.00273790935 * hours +
    centuries * centuries * 0.000026;
  return wrapPos(wrapPos(gmst * 15) + longitude);
}
