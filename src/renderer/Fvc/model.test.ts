/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2027-01-01
 *  @Filename: model.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import type { Keyword, Reply, ReplyCode } from 'renderer/api';
import {
  type FvcKeywords,
  getAvailableChoice,
  getImageName,
  getLoopKind,
  getLoopState,
  getMetrics,
  getPlotPath,
  getProcessedPath,
  KEYWORDS,
  type LoopCommand,
  MAX_IDLE_TIME,
  readReplies,
} from './model';

const PATH = '/data/fcam/61407/fimg-fvc1s-0005.fits';

/** The keywords received in this order. The names do not have the `fvc_`. */
function receive(
  ...received: [name: string, value: unknown, isCopy?: boolean][]
): FvcKeywords {
  return Object.fromEntries(
    received.map(([name, value, isCopy], index): [string, Keyword] => {
      const fullName = `jaeger.fvc_${name}`;
      const id = index + 1;
      const rest = { commander: null, code: 'i', isCopy } as const;
      return [
        fullName,
        { id, date: id, name: fullName, values: [value], ...rest },
      ];
    })
  );
}

const RESULTS: [string, unknown][] = [
  ['centroid_method', 'flex'],
  ['rms', 6.86],
  ['deltarms', 24.7],
  ['perc_90', 8.8],
  ['percent_reached', 59.7],
];

const DONE: LoopCommand = { commandId: 'a', path: PATH, outcome: 'done' };

function getValues(keywords: FvcKeywords) {
  return getMetrics(keywords, getLoopState(keywords, DONE, 10)).map(
    ({ value }) => value
  );
}

it('gets the names of the files', () => {
  expect(getPlotPath(PATH, 'roughTransform')).toBe(
    '/data/fcam/61407/proc-fimg-fvc1s-0005.roughTransform.pdf'
  );
  expect(getProcessedPath(PATH)).toBe(
    '/data/fcam/61407/proc-fimg-fvc1s-0005.fits'
  );
  expect(getImageName(PATH)).toBe('fimg-fvc1s-0005.fits');
});

function reply(
  code: ReplyCode,
  keywords: Record<string, unknown[]> = {},
  commandId: string | null = 'a',
  sender = 'jaeger'
): Reply {
  const rest = {
    id: 1,
    date: 1,
    commander: null,
    internal: false,
    mine: false,
  };
  return { ...rest, sender, commandId, code, keywords, text: '' };
}

describe('command of the loop', () => {
  const image = reply('d', { fvc_filename: [PATH] });
  const result = reply('i', { fvc_percent_reached: [59.7] });

  it('ends when jaeger says so', () => {
    const running = readReplies(null, [reply('>'), image, result]);
    expect(running).toEqual({ ...DONE, outcome: null });
    // Other commands do not matter, including those that jaeger sends to itself.
    const others = [reply(':', {}, 'b'), reply('f', {}, 'a', 'hal')];
    expect(readReplies(running, others)).toBe(running);
    expect(readReplies(running, [reply('i'), reply(':')])).toEqual(DONE);
    expect(readReplies(running, [reply('f')])?.outcome).toBe('failed');
  });

  it('starts again with the next one', () => {
    const next = reply('d', { fvc_filename: ['/b.fits'] }, 'b');
    expect(readReplies(DONE, [next])).toEqual({
      commandId: 'b',
      path: '/b.fits',
      outcome: null,
    });
  });

  it('accepts a single image, and a loop that had already started', () => {
    const exposure = reply(':', { fvc_filename: [PATH] });
    expect(readReplies(null, [exposure])).toEqual(DONE);
    expect(readReplies(null, [result, reply(':')])).toEqual({
      commandId: 'a',
      outcome: 'done',
    });
  });
});

describe('state of the loop', () => {
  const all = receive(['filename', PATH], ...RESULTS);
  const running: LoopCommand = { ...DONE, outcome: null };

  it('runs until the command ends', () => {
    expect(getLoopState({}, null, 10)).toBe('none');
    expect(getLoopState(receive(['filename', null]), null, 10)).toBe('none');
    const image = receive(['filename', PATH]);
    expect(getLoopState(image, running, 10)).toBe('running');
    // The results of an iteration are not the end of the loop.
    expect(getLoopState(all, running, 10)).toBe('running');
    expect(getLoopState(all, DONE, 10)).toBe('done');
    expect(getLoopState(all, { ...DONE, outcome: 'failed' }, 10)).toBe(
      'failed'
    );
    expect(getLoopState(image, DONE, 10)).toBe('missing');
  });

  it('starts again with the image of other loop', () => {
    const next = receive(...RESULTS, ['filename', '/b.fits']);
    // Its reply has not arrived yet.
    expect(getLoopState(next, DONE, 10)).toBe('running');
    expect(
      getMetrics(next, 'running').every(({ value }) => value === '-')
    ).toBe(true);
  });

  it('ends after some time if the end of the command is missed', () => {
    const later = 10 + MAX_IDLE_TIME;
    expect(getLoopState(all, running, later)).toBe('done');
    expect(getLoopState(all, null, later)).toBe('done');
    const image = receive(...RESULTS, ['filename', PATH]);
    expect(getLoopState(image, running, later)).toBe('missing');
  });

  it('is not known from the values before connecting', () => {
    const copies = receive(
      ['percent_reached', 59.7, true],
      ['filename', PATH, true]
    );
    expect(getLoopState(copies, null, 10)).toBe('unknown');
    const image = receive(['filename', PATH, true]);
    expect(getLoopState(image, null, 10)).toBe('unknown');
    // The results arrived while boson was not connected.
    const missed = receive(['filename', PATH], ['percent_reached', 59.7, true]);
    expect(getLoopState(missed, running, 10)).toBe('unknown');
    // Connected after the image, but before its results.
    const late = receive(['percent_reached', 59.7], ['filename', PATH, true]);
    const command = { commandId: 'a', outcome: null };
    expect(getLoopState(late, command, 10)).toBe('running');
    expect(getLoopState(late, { ...command, outcome: 'done' }, 10)).toBe(
      'done'
    );
    const previous = receive(
      ['percent_reached', 59.7, true],
      ['filename', PATH]
    );
    expect(getLoopState(previous, running, 10)).toBe('running');
  });

  it('only allows the plots at the end', () => {
    for (const state of ['done', 'failed'] as const) {
      expect(getAvailableChoice('roughTransform', state)).toBe(
        'roughTransform'
      );
    }
    for (const state of ['none', 'running', 'missing', 'unknown'] as const) {
      expect(getAvailableChoice('roughTransform', state)).toBe('fits');
    }
  });
});

describe('type of the loop', () => {
  const create = (path: string, kind: string): FvcKeywords => {
    const all = receive(['filename', PATH], ...RESULTS);
    const image = all['jaeger.fvc_filename'] as Keyword;
    return { ...all, 'boson.fvcImage': { ...image, values: [path, kind] } };
  };

  it('is that of the command of the image', () => {
    expect(getLoopKind(create(PATH, 'snapshot'))).toBe('snapshot');
    expect(getLoopKind(create(PATH, 'loop'))).toBe('loop');
    expect(getLoopKind(create(PATH, '?'))).toBe('unknown');
    expect(getLoopKind(create('/b.fits', 'snapshot'))).toBe('unknown');
    expect(getLoopKind(receive(['filename', PATH]))).toBe('unknown');
    expect(getLoopKind({})).toBe('unknown');
  });

  it('changes the descriptions of the results, but not their values', () => {
    const loop = getMetrics(create(PATH, 'loop'), 'done');
    const snapshot = getMetrics(create(PATH, 'snapshot'), 'done');
    expect(snapshot.map(({ value }) => value)).toEqual(
      loop.map(({ value }) => value)
    );
    expect(snapshot[0].description).toContain('that they report');
    expect(loop[0].description).toContain('their targets');
  });
});

describe('metrics', () => {
  it('formats the results', () => {
    expect(getValues(receive(['filename', PATH], ...RESULTS))).toEqual([
      '6.86 μm',
      '24.70 μm',
      '8.8 μm',
      '59.7%',
      'flex',
    ]);
    expect(getValues({})).toEqual(KEYWORDS.slice(1, 6).map(() => '?'));
    expect(
      getValues(receive(['filename', PATH], ['percent_reached', null]))
    ).toEqual(['?', '-', '?', '?', '?']);
  });

  it('does not show the change of the RMS of a previous loop', () => {
    const first = receive(
      ['deltarms', 24.7],
      ['filename', PATH],
      ['percent_reached', 2]
    );
    expect(getValues(first)[1]).toBe('-');
    const copies = receive(
      ['filename', PATH, true],
      ['deltarms', 24.7, true],
      ['percent_reached', 2, true]
    );
    expect(getMetrics(copies, 'done')[1].value).toBe('?');
  });
});
