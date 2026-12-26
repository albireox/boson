/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: target.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import type { Keyword } from 'renderer/api';
import { getSystem } from './systems';
import {
  changeFirstCoordinate,
  changeSystem,
  DEFAULT_TARGET,
  describeOptions,
  getAvailable,
  getDefaultTarget,
  getLimits,
  getSlew,
  type Target,
} from './target';

const M31 = { pos1: '00:42:44.33', pos2: '+41:16:07.5', isHours: true };
const get = (target: Partial<Target>, observatory = 'APO') =>
  getSlew({ ...getDefaultTarget(observatory), ...target }, observatory);

describe('slews at APO', () => {
  it('converts the position to degrees', () => {
    expect(get(M31).command).toBe(
      'tcc track 10.6847083, 41.2687500 icrs /rotAngle=0.0000 /rotType=object'
    );
    expect(get({ pos1: '10.5', pos2: '-0:30' }).position).toEqual([10.5, -0.5]);
    expect(
      get({ pos1: '10.5', pos2: '-0:30', isHours: true }).position
    ).toEqual([157.5, -0.5]);
  });

  it('includes the name without the characters that the TCC does not accept', () => {
    expect(get({ ...M31, name: ' M  31 "the" best! ' }).command).toContain(
      ' /name="M 31 the best" '
    );
    expect(get({ ...M31, name: '"' }).command).not.toContain('/name');
  });

  it('includes the date of the system', () => {
    expect(get({ ...M31, system: 'fk5', date: '1975' }).command).toContain(
      ' fk5=1975.000 '
    );
    expect(get({ ...M31, system: 'fk4' })).toMatchObject({ equinox: 1950 });
    expect(get({ ...M31, date: '20' })).toMatchObject({
      errors: { date: 'Must be between 1800 and 2200' },
      command: undefined,
    });
  });

  it('may not move the rotator', () => {
    expect(get({ ...M31, rotation: 'none', angle: 'x' }).command).toBe(
      'tcc track 10.6847083, 41.2687500 icrs /rotType=none'
    );
    // The TCC rejects a rotation without an angle.
    expect(get({ ...M31, angle: '' })).toMatchObject({
      errors: { angle: 'Needed for this rotation' },
      command: undefined,
    });
  });

  it('only includes the options that are not the default ones', () => {
    const { command } = get({
      ...M31,
      keep: {
        arcOffset: true,
        boresight: false,
        gCorrection: true,
        calibration: false,
      },
      azWrap: 'positive',
      rotWrap: 'nearest',
    });
    expect(command).toContain(
      ' /keep=(arcOffset, gCorrection, noCalibration) /azWrap=positive /rotWrap=nearest'
    );
  });

  it('converts the proper motion to the units of the TCC', () => {
    // The TCC needs dRA/dt in arcseconds per century, and Gaia has dRA/dt * cos(dec).
    const { command } = get({
      pos1: '10',
      pos2: '60',
      date: '2016',
      pm1: '100',
      pm2: '-50',
      parallax: '20',
      velocity: '-12.5',
    });
    expect(command).toContain(' icrs=2016.000 ');
    expect(command).toContain(
      ' /pm=(20.00000, -5.00000) /px=0.020000 /rv=-12.500'
    );
    expect(get({ pos1: '0', pos2: '90', pm1: '1' }).errors.pm1).toMatch(/pole/);
  });

  it('can use a reference star', () => {
    expect(get({ ...M31, reference: true }).command).toMatch(/ \/ptError$/);
    expect(
      get({ ...M31, reference: true, minMag: '7', maxMag: '11' }).command
    ).toMatch(/ \/ptError \/magRange=\(7, 11\)$/);
    expect(get({ ...M31, reference: true, minMag: '7' })).toMatchObject({
      errors: { maxMag: 'Write both magnitudes, or none' },
      command: undefined,
    });
  });

  it('does not have a command if something is missing or wrong', () => {
    expect(get({})).toMatchObject({ errors: {}, command: undefined });
    expect(get({ ...M31, pos2: '' })).toMatchObject({
      errors: {},
      command: undefined,
    });
    expect(get({ ...M31, pos1: '25' }).errors.pos1).toBe(
      'Must be between 0 and 24'
    );
    expect(get({ ...M31, pos2: '91' }).errors.pos2).toBeDefined();
    expect(get({ ...M31, pm1: 'x' }).command).toBeUndefined();
  });
});

describe('mount coordinates', () => {
  const mount = changeSystem({ ...DEFAULT_TARGET, ...M31 }, 'mount', 'APO');

  it('does not keep what is not compatible', () => {
    expect(mount).toMatchObject({ pos1: '', pos2: '', rotation: 'none' });
    expect(changeSystem(mount, 'fk5', 'APO').rotation).toBe('object');
    expect(changeSystem({ ...DEFAULT_TARGET, ...M31 }, 'fk5', 'APO').pos1).toBe(
      M31.pos1
    );
  });

  it('ignores the options that are not possible', () => {
    const target: Target = {
      ...mount,
      pos1: '121',
      pos2: '30',
      pm1: '5',
      azWrap: 'middle',
      rotWrap: 'nearest',
      reference: true,
    };
    expect(getSlew(target, 'APO').command).toBe(
      'tcc track 121.0000000, 30.0000000 mount /rotType=none'
    );
    expect(describeOptions(target, 'APO')).toEqual([]);
  });

  it('uses the limits of the axes', () => {
    const keyword = (...values: unknown[]): Keyword => ({
      id: 1,
      date: 0,
      name: '',
      values,
      commander: null,
      code: 'i',
    });
    const limits = getLimits({
      'tcc.AzLim': keyword(-180, 350, 3),
      'tcc.AltLim': keyword(6, 89.5, 3),
      'tcc.RotLim': undefined,
    });
    expect(limits).toEqual({ az: [-180, 350], alt: [6, 89.5], rot: undefined });
    const { errors } = getSlew(
      { ...mount, pos1: '-200', pos2: '3' },
      'APO',
      limits
    );
    expect(errors.pos1).toBe('Must be between -180 and 350');
    expect(errors.pos2).toBe('Must be between 6 and 89.5');
  });
});

describe('slews at LCO', () => {
  it('uses the command of its TCC', () => {
    expect(get({ ...M31, angle: '15' }, 'LCO').command).toBe(
      'lcotcc target 10.6847083, 41.2687500 /posAngle=15.0000'
    );
    expect(get({ ...M31, screen: true }, 'LCO').command).toBe(
      'lcotcc target 10.6847083, 41.2687500 /screen'
    );
  });

  it('accepts the hour angle', () => {
    expect(
      get({ system: 'ha', pos1: '-1:00', pos2: '-29', isHours: true }, 'LCO')
        .command
    ).toBe('lcotcc target -15.0000000, -29.0000000 /ha');
  });

  it('ignores what is only for APO', () => {
    const target = {
      ...M31,
      name: 'M31',
      system: 'fk4',
      date: '1950',
      pm1: '5',
      reference: true,
      azWrap: 'middle' as const,
    };
    expect(get(target, 'LCO').command).toBe(
      'lcotcc target 10.6847083, 41.2687500'
    );
    expect(describeOptions({ ...DEFAULT_TARGET, ...target }, 'LCO')).toEqual(
      []
    );
    expect(getAvailable(DEFAULT_TARGET, 'LCO')).toMatchObject({
      rotation: false,
      angle: true,
      options: false,
    });
  });
});

describe('describeOptions', () => {
  it('lists what may be hidden', () => {
    expect(describeOptions(DEFAULT_TARGET, 'APO')).toEqual([]);
    expect(
      describeOptions(
        {
          ...DEFAULT_TARGET,
          reference: true,
          pm2: '3',
          rotWrap: 'negative',
          keep: { ...DEFAULT_TARGET.keep, boresight: true, calibration: false },
        },
        'APO'
      )
    ).toEqual([
      'Reference star',
      'Keep boresight',
      'Clear calibration',
      'Proper motion',
      'Rot wrap negative',
    ]);
  });
});

describe('units of the first coordinate', () => {
  const icrs = getSystem('icrs', 'APO');

  it('is in degrees unless a sexagesimal value is written', () => {
    let target = changeFirstCoordinate(DEFAULT_TARGET, '157.5', icrs);
    expect(target).toMatchObject({ pos1: '157.5', isHours: false });
    target = changeFirstCoordinate(target, '10:', icrs);
    expect(target.isHours).toBe(true);
  });

  it('does not change it again if the user selects degrees', () => {
    const target = { ...DEFAULT_TARGET, pos1: '10:30' };
    expect(changeFirstCoordinate(target, '10:30:1', icrs).isHours).toBe(false);
  });

  it('does not use hours for an azimuth or a longitude', () => {
    const system = getSystem('galactic', 'APO');
    const target = changeFirstCoordinate(DEFAULT_TARGET, '10:30', system);
    expect(target.isHours).toBe(false);
  });
});
