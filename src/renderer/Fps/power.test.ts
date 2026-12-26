/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: power.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import type { Keyword } from 'renderer/api';
import { getPowerCommand, getPowerDescription, getPowerWarning } from './power';

function keyword(value: unknown): Keyword {
  return {
    id: 1,
    date: 1,
    name: 'x.y',
    values: [value],
    commander: null,
    code: 'i',
  };
}

describe('power', () => {
  it('creates the commands', () => {
    expect(getPowerCommand({ mode: 'on', gfas: false })).toBe(
      'jaeger power on'
    );
    expect(getPowerCommand({ mode: 'on', gfas: true })).toBe(
      'jaeger power on --gfas'
    );
    expect(getPowerCommand({ mode: 'off', gfas: true })).toBe(
      'jaeger power off'
    );
    // Without the devices it would also power off the GFAs.
    expect(getPowerCommand({ mode: 'off', gfas: false })).toBe(
      'jaeger power off PS1 PS2 PS3 PS4 PS5 PS6'
    );
  });

  it('describes each command', () => {
    const descriptions = (['on', 'off'] as const).flatMap((mode) =>
      [true, false].map((gfas) => getPowerDescription({ mode, gfas }))
    );
    expect(new Set(descriptions).size).toBe(4);
  });

  const isCurrent = (value: Keyword | undefined) => value !== undefined;

  it('warns if the FPS is moving or not folded', () => {
    const moving = { 'jaeger.fps_status': keyword('0x12') };
    expect(getPowerWarning('on', moving, isCurrent)).toMatch(/stop the robots/);
    expect(getPowerWarning('off', moving, isCurrent)).toMatch(/lose power/);

    const configured = {
      'jaeger.fps_status': keyword('0x11'),
      'jaeger.folded': keyword(false),
    };
    expect(getPowerWarning('on', configured, isCurrent)).toBeUndefined();
    expect(getPowerWarning('off', configured, isCurrent)).toMatch(/not folded/);

    const folded = { ...configured, 'jaeger.folded': keyword(true) };
    expect(getPowerWarning('off', folded, isCurrent)).toBeUndefined();
  });

  it('warns if the state is not known', () => {
    const folded = {
      'jaeger.fps_status': keyword('0x11'),
      'jaeger.folded': keyword(true),
    };
    expect(getPowerWarning('off', {}, isCurrent)).toMatch(/not known/);
    expect(getPowerWarning('on', folded, () => false)).toMatch(/not known/);
    // It was moving before losing the connection.
    const moving = { 'jaeger.fps_status': keyword('0x12') };
    expect(getPowerWarning('off', moving, () => false)).toMatch(/lose power/);
  });
});
