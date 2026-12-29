/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: EventTracker.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Reply, ReplyCode } from 'renderer/api';
import { describe, expect, it } from 'vite-plus/test';
import EventTracker, { formatElapsed } from './EventTracker';

/** Sends the keywords of an actor, one reply for each, separated by ten seconds. */
function createActor() {
  const tracker = new EventTracker();
  let id = 0;
  return (
    sender: string,
    keywords: [string, unknown[]][],
    code: ReplyCode = 'i'
  ) => {
    const replies = keywords.map(([name, values]): Reply => {
      id += 1;
      return {
        id,
        date: id * 10_000,
        sender,
        commander: null,
        commandId: null,
        code,
        internal: false,
        mine: false,
        keywords: { [name]: values },
        text: '',
      };
    });
    return tracker
      .read(replies)
      .map(({ text, detail, severity, highlight }) => [
        text,
        detail,
        severity === 'normal' ? (highlight ?? severity) : severity,
      ]);
  };
}

describe('EventTracker', () => {
  it('ignores the first and repeated values', () => {
    const send = createActor();
    expect(
      send('apo', [
        ['encl25m', [0]],
        ['encl25m', [0]],
        ['encl25m', [-1]],
        ['encl25m', [16]],
        ['encl25m', [16]],
        ['encl25m', [0]],
      ])
    ).toEqual([
      ['Enclosure open', '', 'normal'],
      ['Enclosure closed', '', 'normal'],
    ]);
  });

  it('ignores the copies of previous values', () => {
    const send = createActor();
    send('jaeger', [['folded', [true]]]);
    expect(send('keys_jaeger', [['folded', [false]]])).toEqual([]);
  });

  it('shows each configuration once', () => {
    const send = createActor();
    const loaded = [1234, 5678, 999, 10, 20, 0, 0, 0, 'a.par', true];
    expect(
      send('jaeger', [
        ['configuration_loaded', loaded],
        ['configuration_loaded', loaded],
        ['configuration_loaded', [-999]],
        ['configuration_loaded', [1235, 5679]],
        ['configuration_loaded', [1236, -999, -999]],
      ])
    ).toEqual([
      ['Configuration 1234', 'design 5678, field 999, cloned', 'normal'],
      ['Configuration 1235', 'design 5679', 'normal'],
      ['Configuration 1236', 'design N/A, field N/A', 'normal'],
    ]);
  });

  it('shows the state of the FPS', () => {
    const send = createActor();
    expect(
      send('jaeger', [
        ['folded', [true]],
        ['locked', [false]],
        ['folded', [false]],
        ['locked', [true]],
      ])
    ).toEqual([
      ['FPS unfolded', '', 'normal'],
      ['FPS locked', '', 'error'],
    ]);
  });

  it('shows the macros and why they end', () => {
    const send = createActor();
    expect(
      send('hal', [
        ['stages', ['goto_field', 'slew', 'guide']],
        ['running_macros', ['goto_field']],
        ['stage_status', ['goto_field', 'slew', 'active', 'guide', 'waiting']],
        ['running_macros', ['goto_field']],
        [
          'stage_status',
          ['goto_field', 'slew', 'failed', 'guide', 'cancelled'],
        ],
        ['running_macros', []],
        ['running_macros', ['expose']],
        ['stage_status', ['expose', 'expose_boss', 'cancelled']],
        ['running_macros', []],
        ['running_macros', ['expose']],
        ['stage_status', ['expose', 'expose_boss', 'finished']],
        ['running_macros', []],
      ])
    ).toEqual([
      ['goto_field started', 'slew, guide', 'normal'],
      ['goto_field failed', 'in slew, after 40 s', 'error'],
      ['expose started', '', 'normal'],
      ['expose cancelled', 'after 20 s', 'warning'],
      ['expose started', '', 'normal'],
      ['expose finished', 'after 20 s', 'normal'],
    ]);
  });

  it('does not invent when a macro started', () => {
    const send = createActor();
    expect(
      send('hal', [
        ['running_macros', ['expose']],
        ['running_macros', []],
      ])
    ).toEqual([['expose finished', '', 'normal']]);
  });

  it('shows the scripts', () => {
    const send = createActor();
    expect(
      send('hal', [
        ['running_scripts', []],
        ['running_scripts', ['test']],
        ['running_scripts', []],
      ])
    ).toEqual([
      ['Script test started', '', 'normal'],
      ['Script test ended', 'after 10 s', 'normal'],
    ]);
  });

  it('shows the guider', () => {
    const send = createActor();
    expect(
      send('cherno', [
        ['guider_status', ['0x1']],
        ['offset', [0, 0, 0]],
        ['enabled_axes', ['ra', 'dec']],
        ['guider_status', ['0x2']],
        ['guider_status', ['0x4']],
        ['offset', [1.5, -2, 0]],
        ['enabled_axes', []],
        ['guider_status', ['0x1']],
        ['guider_status', ['0x2']],
        ['guider_status', ['0x21']],
      ])
    ).toEqual([
      ['Guider started', '', 'normal'],
      ['Guider offset', 'RA +1.5″, Dec -2″, PA 0″', 'normal'],
      ['Corrections enabled', 'none', 'warning'],
      ['Guider stopped', 'after 40 s', 'normal'],
      ['Guider started', '', 'normal'],
      ['Guider failed', 'after 10 s', 'error'],
    ]);
  });

  it('shows the BOSS exposures at APO', () => {
    const send = createActor();
    expect(
      send('boss', [
        ['exposureState', ['IDLE', 0, 0]],
        ['exposureState', ['FLUSHING', 0, 0]],
        ['exposureState', ['INTEGRATING', 900, 0]],
        ['exposureState', ['PAUSED', 900, 100]],
        ['exposureState', ['INTEGRATING', 900, 100]],
        ['exposureState', ['READING', 69.7, 0]],
        ['exposureId', [408843]],
        ['exposureState', ['IDLE', 0, 0]],
        ['exposureState', ['INTEGRATING', 4, 0]],
        ['exposureState', ['ABORTED', 0, 0]],
        ['exposureState', ['IDLE', 0, 0]],
      ])
    ).toEqual([
      ['Exposure started', '900 s', 'info'],
      ['Exposure finished', '408843', 'success'],
      ['Exposure started', '4 s', 'info'],
      ['Exposure aborted', '', 'warning'],
    ]);
  });

  it('shows the BOSS exposures at LCO', () => {
    const send = createActor();
    expect(
      send('yao', [
        ['sp2_status_names', ['IDLE', 'POWERON']],
        ['sp2_status_names', ['EXPOSING', 'POWERON']],
        ['sp2_status_names', ['READOUT_PENDING', 'POWERON']],
        ['filenames', ['/data/60000/sdR-b2-1.fit.gz', '/data/sdR-r2-1.fit.gz']],
      ])
    ).toEqual([
      ['Exposure started', '', 'info'],
      ['Exposure finished', 'sdR-b2-1.fit.gz, sdR-r2-1.fit.gz', 'success'],
    ]);
  });

  it('shows the exposures aborted at LCO', () => {
    const send = createActor();
    const status = (...names: string[]): [string, unknown[]] => [
      'sp2_status_names',
      [...names, 'POWERON'],
    ];
    const exposing = status('EXPOSING', 'READOUT_PENDING');
    const pending = status('IDLE', 'READOUT_PENDING');
    const started = ['Exposure started', '', 'info'];

    // It is read normally.
    expect(
      send('yao', [
        status('IDLE'),
        exposing,
        pending,
        status('READING'),
        status('IDLE'),
        status('FETCHING'),
        status('IDLE'),
      ])
    ).toEqual([started]);
    expect(
      send('yao', [exposing, pending, pending, status('IDLE'), status('IDLE')])
    ).toEqual([started, ['Exposure aborted', '', 'warning']]);
    // The connection was lost during the exposure.
    expect(send('yao', [exposing, status('IDLE')])).toEqual([started]);
  });

  it('shows the movement of the collimator at LCO', () => {
    const send = createActor();
    expect(
      send('yao', [
        ['motor_positions', [1500, 1500, 1500]],
        ['motor_positions', [1502, 1499, 1500]],
        ['motor_positions', [-999, -999, -999]],
        ['motor_positions', [1503, 1500, 1500]],
        ['motor_positions', [1603, 1400, 1500]],
      ])
    ).toEqual([
      ['Collimator moved', 'A +3, B 0, C 0 µm', 'info'],
      ['Collimator moved', 'A +100, B -100, C 0 µm', 'info'],
    ]);
  });

  it('shows the movement of the collimator', () => {
    const send = createActor();
    expect(
      send('boss', [
        ['motorPosition', [-100, 0, 50]],
        ['motorPosition', [-100, 0, 50]],
        ['motorPosition', [-100, 0]],
        ['motorPosition', [-90, -10, 50]],
      ])
    ).toEqual([['Collimator moved', 'A +10, B -10, C 0 steps', 'info']]);
  });

  it('shows the result of the Hartmanns', () => {
    const send = createActor();
    send('hartmann', [
      ['r1PistonMove', [120]],
      ['b1RingMove', [3.2]],
    ]);
    send('hartmann', [['sp1Residuals', [5, 1.2, 'Bad angle']]], 'w');
    expect(
      send('hartmann', [
        ['sp1AverageMove', [115]],
        // The previous values are not used again.
        ['sp1AverageMove', [3]],
      ])
    ).toEqual([
      [
        'Hartmann sp1',
        'average move 115 steps, r1 piston 120 steps, b1 ring 3.2°, residuals r 5 steps, b 1.2°, Bad angle',
        'warning',
      ],
      ['Hartmann sp1', 'average move 3 steps', 'info'],
    ]);
  });

  it('shows the APOGEE exposures', () => {
    const send = createActor();
    expect(
      send('apogee', [
        ['exposureState', ['Done', 'object', 47, 'apR-1']],
        ['ditherPosition', [13.5, 'B']],
        ['exposureState', ['Exposing', 'OBJECT', 47, 'apR-2']],
        ['exposureState', ['Exposing', 'OBJECT', 47, 'apR-2']],
        ['exposureState', ['Stopping', 'OBJECT', 47, 'apR-2']],
        ['exposureState', ['Stopped', 'OBJECT', 47, 'apR-2']],
        ['ditherPosition', [1, '?']],
        ['exposureState', ['Exposing', 'DARK', 10, 'apR-3']],
        ['exposureState', ['Failed', 'DARK', 10, 'apR-3']],
      ])
    ).toEqual([
      ['Exposure started', 'apR-2, object, 47 reads, dither B', 'info'],
      ['Exposure stopped', 'apR-2', 'warning'],
      ['Exposure started', 'apR-3, dark, 10 reads', 'info'],
      ['Exposure failed', 'apR-3', 'error'],
    ]);
  });

  it('accepts the APOGEE states in lower case, as the actor sends them', () => {
    const send = createActor();
    expect(
      send('apogee', [
        ['exposureState', ['done', 'ArcLamp', 12, 'apRaw-1']],
        ['exposureState', ['exposing', 'ArcLamp', 12, 'apRaw-2']],
        ['exposureState', ['done', 'ArcLamp', 12, 'apRaw-2']],
        ['exposureState', ['exposing', 'Dark', 3, 'apRaw-3']],
        ['exposureState', ['stopping', 'Dark', 3, 'apRaw-3']],
        ['exposureState', ['stopped', 'Dark', 3, 'apRaw-3']],
        ['exposureState', ['failed', 'Dark', 3, 'apRaw-4']],
      ])
    ).toEqual([
      ['Exposure started', 'apRaw-2, arclamp, 12 reads', 'info'],
      ['Exposure finished', 'apRaw-2', 'success'],
      ['Exposure started', 'apRaw-3, dark, 3 reads', 'info'],
      ['Exposure stopped', 'apRaw-3', 'warning'],
      ['Exposure failed', 'apRaw-4', 'error'],
    ]);
  });

  it('shows the gang connector', () => {
    const send = createActor();
    expect(
      send('mcp', [
        ['apogeeGang', [18]],
        ['apogeeGang', [17]],
      ])
    ).toEqual([['Gang connector', 'Disconnected, FPI', 'warning']]);
  });
});

it('formats the elapsed time', () => {
  expect(formatElapsed(-5)).toBe('0 s');
  expect(formatElapsed(312_000)).toBe('5 min 12 s');
  expect(formatElapsed(3_780_000)).toBe('1 h 3 min');
});
