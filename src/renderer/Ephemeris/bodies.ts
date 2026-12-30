/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-27
 *  @Filename: bodies.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// The positions of the Sun and the Moon, from Astronomical Algorithms (Meeus, chapters 25,
// 47, and 48) without the smallest terms. They are good to some hundredths of a degree,
// which is some seconds in the time at which they rise or set. Angles are in degrees.

import {
  atan2d,
  cosd,
  julianDay,
  lmst,
  sind,
  TAI_MINUS_UTC,
  wrapPos,
} from 'renderer/tcc';

export type Body = 'sun' | 'moon';

export interface Site {
  longitude: number;
  latitude: number;
}

/** Ecliptic coordinates, with the apparent equinox of the date. */
interface Ecliptic {
  longitude: number;
  latitude: number;
}

export interface MoonPhase {
  /** The fraction of the disk that is illuminated. */
  illumination: number;
  name: string;
}

const TT_MINUS_TAI = 32.184;
const EARTH_RADIUS = 6378.14;

const asind = (value: number) => atan2d(value, Math.sqrt(1 - value * value));

/** Centuries of terrestrial time since J2000. */
const getCenturies = (unixSeconds: number) =>
  (julianDay(unixSeconds + TAI_MINUS_UTC + TT_MINUS_TAI) - 2451545) / 36525;

/** The longitude of the ascending node of the Moon, for the nutation. */
const getNode = (t: number) => 125.04 - 1934.136 * t;

const getNutation = (t: number) => -0.00478 * sind(getNode(t));

const getObliquity = (t: number) =>
  23.439291 - 0.0130042 * t + 0.00256 * cosd(getNode(t));

export function getSun(unixSeconds: number): Ecliptic {
  const t = getCenturies(unixSeconds);
  const anomaly = 357.52911 + 35999.05029 * t;
  const centre =
    (1.914602 - 0.004817 * t) * sind(anomaly) +
    0.019993 * sind(2 * anomaly) +
    0.000289 * sind(3 * anomaly);
  const aberration = -0.00569;
  return {
    longitude: wrapPos(
      280.46646 + 36000.76983 * t + centre + aberration + getNutation(t)
    ),
    latitude: 0,
  };
}

/**
 * The multiples of the elongation, the anomaly of the Sun, the anomaly of the Moon, and
 * the argument of latitude, and the coefficients for the longitude, in 1e-6 degrees, and
 * the distance, in metres.
 */
const LONGITUDE_TERMS = [
  [0, 0, 1, 0, 6288774, -20905355],
  [2, 0, -1, 0, 1274027, -3699111],
  [2, 0, 0, 0, 658314, -2955968],
  [0, 0, 2, 0, 213618, -569925],
  [0, 1, 0, 0, -185116, 48888],
  [0, 0, 0, 2, -114332, -3149],
  [2, 0, -2, 0, 58793, 246158],
  [2, -1, -1, 0, 57066, -152138],
  [2, 0, 1, 0, 53322, -170733],
  [2, -1, 0, 0, 45758, -204586],
  [0, 1, -1, 0, -40923, -129620],
  [1, 0, 0, 0, -34720, 108743],
  [0, 1, 1, 0, -30383, 104755],
  [2, 0, 0, -2, 15327, 10321],
  [0, 0, 1, 2, -12528, 0],
  [0, 0, 1, -2, 10980, 79661],
  [4, 0, -1, 0, 10675, -34782],
  [0, 0, 3, 0, 10034, -23210],
  [4, 0, -2, 0, 8548, -21636],
  [2, 1, -1, 0, -7888, 24208],
  [2, 1, 0, 0, -6766, 30824],
  [1, 0, -1, 0, -5163, -8379],
  [1, 1, 0, 0, 4987, -16675],
  [2, -1, 1, 0, 4036, -12831],
  [2, 0, 2, 0, 3994, -10445],
  [4, 0, 0, 0, 3861, -11650],
  [2, 0, -3, 0, 3665, 14403],
] as const;

/** The same multiples, and the coefficients for the latitude. */
const LATITUDE_TERMS = [
  [0, 0, 0, 1, 5128122],
  [0, 0, 1, 1, 280602],
  [0, 0, 1, -1, 277693],
  [2, 0, 0, -1, 173237],
  [2, 0, -1, 1, 55413],
  [2, 0, -1, -1, 46271],
  [2, 0, 0, 1, 32573],
  [0, 0, 2, 1, 17198],
  [2, 0, 1, -1, 9266],
  [0, 0, 2, -1, 8822],
  [2, -1, 0, -1, 8216],
  [2, 0, -2, -1, 4324],
  [2, 0, 1, 1, 4200],
] as const;

/** The position of the Moon from the centre of the Earth, and its distance in km. */
export function getMoon(unixSeconds: number): Ecliptic & { distance: number } {
  const t = getCenturies(unixSeconds);
  const elongation = 297.8501921 + 445267.1114034 * t;
  const sunAnomaly = 357.5291092 + 35999.0502909 * t;
  const moonAnomaly = 134.9633964 + 477198.8675055 * t;
  const argument = 93.272095 + 483202.0175233 * t;
  const getAngle = (d: number, m: number, mm: number, f: number) =>
    d * elongation + m * sunAnomaly + mm * moonAnomaly + f * argument;

  let longitude = 0;
  let distance = 385000.56;
  for (const [d, m, mm, f, sine, cosine] of LONGITUDE_TERMS) {
    const angle = getAngle(d, m, mm, f);
    longitude += sine * 1e-6 * sind(angle);
    distance += cosine * 1e-3 * cosd(angle);
  }
  let latitude = 0;
  for (const [d, m, mm, f, sine] of LATITUDE_TERMS) {
    latitude += sine * 1e-6 * sind(getAngle(d, m, mm, f));
  }

  const mean = 218.3164477 + 481267.88123421 * t;
  return {
    longitude: wrapPos(mean + longitude + getNutation(t)),
    latitude,
    distance,
  };
}

/**
 * The altitude and azimuth, from the south to the east as in the TCC, of the centre of a
 * body from a site, without the refraction.
 */
export function getAltAz(body: Body, unixSeconds: number, site: Site) {
  const moon = body === 'moon' ? getMoon(unixSeconds) : undefined;
  const { longitude, latitude } = moon ?? getSun(unixSeconds);
  const obliquity = getObliquity(getCenturies(unixSeconds));

  const ra = atan2d(
    sind(longitude) * cosd(obliquity) -
      (sind(latitude) / cosd(latitude)) * sind(obliquity),
    cosd(longitude)
  );
  const dec = asind(
    sind(latitude) * cosd(obliquity) +
      cosd(latitude) * sind(obliquity) * sind(longitude)
  );
  const ha = lmst(unixSeconds, site.longitude) - ra;
  const altitude = asind(
    sind(site.latitude) * sind(dec) + cosd(site.latitude) * cosd(dec) * cosd(ha)
  );
  const az = wrapPos(
    atan2d(
      -cosd(dec) * sind(ha),
      sind(site.latitude) * cosd(dec) * cosd(ha) -
        cosd(site.latitude) * sind(dec)
    )
  );
  // The Moon is close enough for its altitude to depend on the position in the Earth.
  const alt = moon
    ? atan2d(sind(altitude) - EARTH_RADIUS / moon.distance, cosd(altitude))
    : altitude;
  return { alt, az };
}

/** The altitude of the centre of a body from a site, without the refraction. */
export const getAltitude = (body: Body, unixSeconds: number, site: Site) =>
  getAltAz(body, unixSeconds, site).alt;

const PHASES = [
  'New',
  'Waxing crescent',
  'First quarter',
  'Waxing gibbous',
  'Full',
  'Waning gibbous',
  'Last quarter',
  'Waning crescent',
];

export function getMoonPhase(unixSeconds: number): MoonPhase {
  const sun = getSun(unixSeconds);
  const moon = getMoon(unixSeconds);
  const difference = wrapPos(moon.longitude - sun.longitude);
  const cosElongation = cosd(moon.latitude) * cosd(difference);
  return {
    illumination: (1 - cosElongation) / 2,
    // Each main phase is about one day long, and the others are between them.
    name:
      [0, 90, 180, 270, 360]
        .map((angle, index) =>
          Math.abs(difference - angle) < 6 ? PHASES[(index * 2) % 8] : undefined
        )
        .find((name) => name !== undefined) ??
      PHASES[Math.floor(difference / 90) * 2 + 1],
  };
}
