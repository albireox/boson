/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: commands.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import * as commands from './commands';

describe('commands', () => {
  it('builds the commands of the devices', () => {
    expect(commands.getCollimatorMoveCommand('piston', -1, '25')).toBe(
      'apogee coll piston=-25'
    );
    expect(commands.getCollimatorMoveCommand('pitch', 1, '0.75')).toBe(
      'apogee coll pitch=0.75'
    );
    expect(commands.getColdShutterCommand('open')).toBe('apogee shutter open');
    expect(commands.getColdShutterCommand('close')).toBe(
      'apogee shutter close'
    );
    expect(commands.getLedCommand(5)).toBe('apogee shutter ledControl=5');
    expect(commands.getCalShutterCommand('open')).toBe('apogeecal shutterOpen');
    expect(commands.getCalShutterCommand('close')).toBe(
      'apogeecal shutterClose'
    );
    expect(commands.getCalSourceCommand('a"b\\', null)).toBe(
      'apogeecal sourceOn source="a\\"b\\\\"'
    );
    expect(commands.getCalSourceCommand('UNe', true)).toBe(
      'apogeecal sourceOff source="UNe"'
    );
    expect(commands.getFpiShutterCommand('open')).toBe('apogeefpi open');
    expect(commands.getFpiShutterCommand('close')).toBe('apogeefpi close');
  });
});
