/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: systems.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// The coordinate systems that the telescopes accept.

export type SystemName =
  | 'icrs'
  | 'fk5'
  | 'fk4'
  | 'galactic'
  | 'geocentric'
  | 'topocentric'
  | 'observed'
  | 'mount'
  | 'ha';

export interface System {
  name: SystemName;
  label: string;
  description: string;
  /** Names of the coordinates. */
  axes: [string, string];
  /** Whether the first coordinate is usually in hours. */
  isHours: boolean;
  /** The date that it accepts. That of FK5 and FK4 is also the one of the equinox. */
  date?: { label: 'Epoch' | 'Equinox'; default?: number };
}

const RA_DEC: [string, string] = ['RA', 'Dec'];
const AZ_ALT: [string, string] = ['Az', 'Alt'];

const ICRS: System = {
  name: 'icrs',
  label: 'ICRS',
  description: 'Mean RA and Dec, as in Gaia. The same as FK5 J2000',
  axes: RA_DEC,
  isHours: true,
  date: { label: 'Epoch', default: 2000 },
};

/** Those of the TCC at APO, except the ones that are not in the sky. */
const APO_SYSTEMS: System[] = [
  ICRS,
  {
    name: 'fk5',
    label: 'FK5',
    description: 'Mean RA and Dec, IAU 1976',
    axes: RA_DEC,
    isHours: true,
    date: { label: 'Equinox', default: 2000 },
  },
  {
    name: 'fk4',
    label: 'FK4',
    description: 'Mean RA and Dec, before 1984',
    axes: RA_DEC,
    isHours: true,
    date: { label: 'Equinox', default: 1950 },
  },
  {
    name: 'galactic',
    label: 'Galactic',
    description: 'Galactic longitude and latitude, IAU 1958',
    axes: ['Long', 'Lat'],
    isHours: false,
    date: { label: 'Epoch' },
  },
  {
    name: 'geocentric',
    label: 'Geocentric',
    description: 'Current apparent RA and Dec',
    axes: RA_DEC,
    isHours: true,
  },
  {
    name: 'topocentric',
    label: 'Topocentric',
    description: 'Current azimuth and altitude, without refraction',
    axes: AZ_ALT,
    isHours: false,
  },
  {
    name: 'observed',
    label: 'Observed',
    description: 'Current azimuth and altitude, with refraction',
    axes: AZ_ALT,
    isHours: false,
  },
  {
    name: 'mount',
    label: 'Mount',
    description: 'Position of the axes. The telescope does not track',
    axes: AZ_ALT,
    isHours: false,
  },
];

/** See `target.py` in lcoTCC. It does not accept any date. */
const LCO_SYSTEMS: System[] = [
  { ...ICRS, description: 'Mean RA and Dec, J2000', date: undefined },
  {
    name: 'ha',
    label: 'Hour angle',
    description: 'Hour angle, positive to the west, and Dec',
    axes: ['HA', 'Dec'],
    isHours: true,
  },
];

export function getSystems(observatory: string) {
  return observatory === 'LCO' ? LCO_SYSTEMS : APO_SYSTEMS;
}

export function getSystem(name: string, observatory: string) {
  const systems = getSystems(observatory);
  return systems.find((system) => system.name === name) ?? systems[0];
}
