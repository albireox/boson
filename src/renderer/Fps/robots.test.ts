/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-28
 *  @Filename: robots.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import type { Keyword } from 'renderer/api';
import {
  getBlockedReason,
  getRobotCommand,
  getRobotDescription,
  getRobotWarning,
  type RobotAction,
} from './robots';

const ACTIONS: RobotAction[] = ['unlock', 'unwind', 'explode'];

function getKeywords(status: string, locked: boolean) {
  const keyword = { id: 1, date: 1, commander: null, code: 'i' as const };
  return {
    'jaeger.fps_status': {
      ...keyword,
      name: 'jaeger.fps_status',
      values: [status],
    },
    'jaeger.locked': { ...keyword, name: 'jaeger.locked', values: [locked] },
  };
}

const idle = getKeywords('0x11', false);
const moving = getKeywords('0x12', false);
const locked = getKeywords('0x11', true);

const isCurrent = (value: Keyword | undefined): boolean => value !== undefined;
const isNotCurrent = () => false;

describe('robots', () => {
  it('creates the commands', () => {
    expect(ACTIONS.map(getRobotCommand)).toEqual([
      'jaeger unlock',
      'jaeger unwind',
      'jaeger explode 5',
    ]);
    expect(new Set(ACTIONS.map(getRobotDescription)).size).toBe(3);
  });

  const getReasons = (...args: [typeof idle, typeof isCurrent]) =>
    ACTIONS.map((action) => getBlockedReason(action, ...args));

  it('does not move the robots if they are moving or locked', () => {
    expect(getReasons(idle, isCurrent)).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
    expect(getReasons(moving, isCurrent)).toEqual(
      ACTIONS.map(() => 'The FPS is moving.')
    );
    const reason = 'The FPS is locked. Unlock it first.';
    expect(getReasons(locked, isCurrent)).toEqual([undefined, reason, reason]);
  });

  it('can unlock if the status has not changed after a collision', () => {
    const collided = getKeywords('0x12', true);
    expect(getBlockedReason('unlock', collided, isCurrent)).toBeUndefined();
    expect(getRobotWarning('unlock', collided, isCurrent)).toBeUndefined();
  });

  it('warns, but does not block, if the state is not known', () => {
    for (const keywords of [idle, moving, locked]) {
      expect(getReasons(keywords, isNotCurrent)).toEqual([
        undefined,
        undefined,
        undefined,
      ]);
    }
    for (const action of ACTIONS) {
      expect(getBlockedReason(action, {}, isCurrent)).toBeUndefined();
      expect(getRobotWarning(action, {}, isCurrent)).toMatch(/not known/);
      expect(getRobotWarning(action, idle, isNotCurrent)).toMatch(/not known/);
    }
  });

  it('warns if something changes before confirming', () => {
    expect(getRobotWarning('unwind', idle, isCurrent)).toBeUndefined();
    expect(getRobotWarning('unwind', moving, isCurrent)).toMatch(/is moving/);
    expect(getRobotWarning('explode', locked, isCurrent)).toMatch(/is locked/);
    expect(getRobotWarning('unlock', idle, isCurrent)).toMatch(/not locked/);
  });
});
