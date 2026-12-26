/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: ScriptSteps.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import type { Reply, ReplyCode } from 'renderer/api';
import { ScriptSteps } from './ScriptSteps';

const reply = (commandId: string, code: ReplyCode, text?: string): Reply => ({
  id: 1,
  date: 0,
  sender: 'hal',
  commander: null,
  commandId,
  code,
  internal: true,
  mine: true,
  keywords: text === undefined ? {} : { text: [text] },
  text: '',
});

describe('ScriptSteps', () => {
  it('waits until the command is done', async () => {
    const collector = new ScriptSteps();
    collector.add([reply('a', 'i', 'one'), reply('b', 'i', 'other')]);
    const steps = collector.wait('a');
    collector.add([reply('a', 'i', 'two'), reply('a', ':')]);
    expect(await steps).toEqual(['one', 'two']);
  });

  it('keeps the steps received before asking for them', async () => {
    const collector = new ScriptSteps();
    collector.add([reply('a', 'i', 'one'), reply('a', ':')]);
    expect(await collector.wait('a')).toEqual(['one']);
  });
});
