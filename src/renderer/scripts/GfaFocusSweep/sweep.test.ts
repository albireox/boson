/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: sweep.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import {
  getBestFocus,
  getFwhm,
  getMedian,
  getMixedOrder,
  getPositions,
} from './fit';
import runSweep from './sweep';

const OPTIONS = {
  offset: 0,
  points: 5,
  step: 50,
  exposureTime: 5,
  exposures: 1,
  mixed: false,
  useBest: true,
};
const EXPOSE = 'cherno acquire --no-apply --exposure-time 5';

/** A telescope with its best focus at 130, and other values if they are in `changes`. */
function getTelescope(observatory: string, changes = {}) {
  const telescope = {
    focus: 100.04,
    exposure: 10,
    sent: [] as string[],
    logged: [] as string[],
    guider: '0x1',
    macros: [] as string[],
    /** Command that fails. */
    fail: '',
    /** Positions in which the field cannot be solved. */
    unsolved: [] as number[],
    getFwhm: (focus: number) => 1 + ((focus - 130) / 100) ** 2,
    /** The user presses Stop during this command, counting from 1. */
    stopAt: Infinity,
    ...changes,
  };
  let data: unknown[] = [];
  let stopped = false;
  const check = () => {
    if (stopped) throw new Error('by the user');
  };
  const context = {
    dryRun: false,
    async send(command: string) {
      check();
      telescope.sent.push(command);
      if (telescope.sent.length === telescope.stopAt) stopped = true;
      check();
      if (command === telescope.fail) throw new Error(`${command} failed`);
      const focus = /set focus=(.*)/.exec(command);
      if (focus) telescope.focus = Number(focus[1]);
      if (!command.startsWith('cherno acquire')) return;
      telescope.exposure += 1;
      if (telescope.unsolved.includes(telescope.focus)) return;
      const fwhm = telescope.getFwhm(telescope.focus);
      data = [telescope.exposure, 1, fwhm, 0, 2, fwhm + 5, 0, 3, fwhm - 0.1, 0];
    },
    sleep: async () => check(),
    keyword: (name: string) => {
      check();
      return {
        [observatory === 'APO' ? 'tcc.SecFocus' : 'lcotcc.secFocus']: [
          telescope.focus,
        ],
        'cherno.guider_status': [telescope.guider],
        'cherno.focus_data': data,
        'hal.running_macros': telescope.macros,
      }[name]!;
    },
    setting: () => {
      throw new Error('it does not have settings');
    },
    highlightLine: check,
    log: (message: string) => {
      check();
      telescope.logged.push(message);
    },
  };
  return { telescope, context };
}

const getMoves = (sent: string[]) =>
  sent.filter((command) => /^(lco)?tcc set/.test(command));

it('calculates the positions and the FWHM', () => {
  expect(getPositions(100, 5, 50)).toEqual([0, 50, 100, 150, 200]);
  expect(getPositions(0, 4, 10)).toEqual([-15, -5, 5, 15]);
  expect(getMedian([3, 1, 2])).toBe(2);
  expect(getMedian([4, 1])).toBe(2.5);
  expect(getMedian([])).toBeUndefined();
  // The last camera could not measure it.
  expect(getFwhm([7, 1, 1, 0, 3, '1.5', 0, 4, -999, 0])).toBe(1.25);
  expect(getFwhm([7])).toBeUndefined();
  expect(getFwhm([])).toBeUndefined();
});

it('mixes the order of the positions', () => {
  expect(getMixedOrder(getPositions(0, 7, 50))).toEqual([
    0, 100, -50, 150, -100, 50, -150,
  ]);
  expect(getMixedOrder(getPositions(0, 5, 50))).toEqual([
    0, 100, -50, 50, -100,
  ]);

  // All the numbers of positions that the window accepts.
  for (let points = 5; points <= 15; points += 1) {
    const sorted = getPositions(10, points, 20);
    const mixed = getMixedOrder(sorted);
    expect([...mixed].sort((a, b) => a - b)).toEqual(sorted);

    // The focus goes up and down in turn, and does not follow the time.
    const moves = mixed.slice(1).map((focus, index) => focus - mixed[index]);
    moves.forEach((move, index) => expect(move > 0).toBe(index % 2 === 0));
    const middle = (points - 1) / 2;
    const covariance = mixed.reduce(
      (total, focus, index) => total + ((index - middle) * (focus - 10)) / 20,
      0
    );
    const variance = (points * (points ** 2 - 1)) / 12;
    // It would be 1 from the lowest to the highest. The worst case is 0.5, with five.
    expect(Math.abs(covariance / variance)).toBeLessThan(0.51);
  }
});

it('finds the minimum of the parabola', () => {
  const getPoints = (focus: number[], getValue: (x: number) => number) =>
    focus.map((x) => ({ focus: x, fwhm: getValue(x) }));
  // Not evenly spaced, as when some are missing.
  const best = getBestFocus(
    getPoints(
      [-1300, -1250, -1150, -1050, -1000],
      (x) => 0.9 + ((x + 1180) / 90) ** 2
    )
  );
  expect(best.focus).toBeCloseTo(-1180, 5);
  expect(best.fwhm).toBeCloseTo(0.9, 5);

  for (const [getValue, message] of [
    [(x: number) => 3 - x ** 2 / 1e4, /minimum/],
    [() => 1, /minimum/],
    [(x: number) => 1 + ((x - 300) / 100) ** 2, /outside/],
  ] as const) {
    expect(() =>
      getBestFocus(getPoints([-100, -50, 0, 50, 100], getValue))
    ).toThrow(message);
  }
  expect(() => getBestFocus(getPoints([0, 1, 2], (x) => x))).toThrow(/needed/);
});

describe.each([
  ['APO', 'tcc'],
  ['LCO', 'lcotcc'],
])('at %s', (observatory, tcc) => {
  const create = (changes = {}) => {
    const { telescope, context } = getTelescope(observatory, changes);
    const run = (options = OPTIONS) => runSweep(context, observatory, options);
    return { telescope, run };
  };

  it('goes to the best focus', async () => {
    const { telescope, run } = create();
    await run();
    expect(telescope.sent.slice(0, 5)).toEqual([
      'hal status',
      'cherno status',
      `${tcc} show focus`,
      `${tcc} set focus=0.0`,
      EXPOSE,
    ]);
    expect(getMoves(telescope.sent)).toHaveLength(6);
    expect(Math.abs(telescope.focus - 130)).toBeLessThan(0.2);
  });

  it('sweeps in mixed order if asked', async () => {
    const { telescope, run } = create({ focus: 100 });
    await run({ ...OPTIONS, points: 7, exposures: 3, mixed: true });
    const moves = getMoves(telescope.sent);
    expect(moves.slice(0, 7)).toEqual(
      [100, 200, 50, 250, 0, 150, -50].map(
        (focus) => `${tcc} set focus=${focus.toFixed(1)}`
      )
    );
    // Only moves again to go to the best focus.
    expect(moves).toHaveLength(8);
    expect(telescope.sent.filter((command) => command === EXPOSE)).toHaveLength(
      21
    );
    expect(Math.abs(telescope.focus - 130)).toBeLessThan(0.2);
    expect(telescope.logged).toContain('The positions are in mixed order');
  });

  it('goes back to the initial focus if asked', async () => {
    const { telescope, run } = create();
    await run({ ...OPTIONS, useBest: false });
    expect(telescope.sent.at(-1)).toBe(`${tcc} set focus=100.0`);
  });

  it('ignores the positions that are not solved', async () => {
    const { telescope, run } = create({ unsolved: [0] });
    await run();
    expect(Math.abs(telescope.focus - 130)).toBeLessThan(0.2);

    const other = create({ unsolved: [0, 200] });
    await expect(other.run()).rejects.toThrow(/3 positions/);
    expect(other.telescope.sent.at(-1)).toBe(`${tcc} set focus=100.0`);
  });

  it('does not start if something is running, unknown, or too far', async () => {
    for (const [changes, options, message] of [
      [{ guider: '0x2' }, OPTIONS, /guider is running/],
      [{ guider: undefined }, OPTIONS, /guider is not known/],
      [{ macros: ['expose'] }, OPTIONS, /HAL is running expose/],
      [{ focus: NaN }, OPTIONS, /focus is not known/],
      [{}, { ...OPTIONS, points: 15, step: 200 }, /more than/],
    ] as const) {
      const { telescope, run } = create(changes);
      await expect(run(options)).rejects.toThrow(message);
      expect(telescope.sent).toHaveLength(3);
    }
  });

  it('goes back if an exposure fails, but not if the focus does', async () => {
    const { telescope, run } = create({ fail: EXPOSE });
    await expect(run()).rejects.toThrow(/acquire.* failed/);
    expect(telescope.sent.slice(3)).toEqual([
      `${tcc} set focus=0.0`,
      EXPOSE,
      `${tcc} set focus=100.0`,
    ]);

    const other = create({ fail: `${tcc} set focus=50.0` });
    await expect(other.run()).rejects.toThrow(/focus=50.0 failed/);
    expect(other.telescope.sent.at(-1)).toBe(`${tcc} set focus=50.0`);
  });

  it('does not send anything after it is stopped', async () => {
    for (let stopAt = 1; stopAt <= 14; stopAt += 1) {
      for (const mixed of [false, true]) {
        const { telescope, run } = create({ stopAt });
        await expect(run({ ...OPTIONS, mixed })).rejects.toThrow(/by the user/);
        expect(telescope.sent).toHaveLength(stopAt);
      }
    }
  });
});
