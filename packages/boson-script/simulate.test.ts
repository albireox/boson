/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: simulate.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, expect, test } from 'vite-plus/test';

const SIMULATE = fileURLToPath(new URL('./simulate.js', import.meta.url));

const SCRIPT = `var bosonScript = { default: {
  keywords: ['mcp.ffLamp'],
  parameters: { times: { label: 'Times', default: 2, min: 1, integer: true } },
  async run({ send, sleep, keyword, log }, { times }) {
    log('Lamp ' + keyword('mcp.ffLamp').join());
    for (let time = 0; time < times; time += 1) {
      await send('mcp ff_on');
      await sleep(1000);
    }
    await send('tcc ping');
  },
} };`;

let directory = '';

beforeAll(() => {
  directory = mkdtempSync(join(tmpdir(), 'boson-script-'));
  writeFileSync(join(directory, 'index.js'), SCRIPT);
  writeFileSync(
    join(directory, 'manifest.json'),
    JSON.stringify({ apiVersion: 1, name: 'Test', actors: ['mcp'] })
  );
});

afterAll(() => rmSync(directory, { recursive: true }));

function simulate(...options: string[]) {
  const { status, stdout, stderr } = spawnSync(
    process.execPath,
    [SIMULATE, directory, ...options],
    { encoding: 'utf8' }
  );
  return { status, lines: (stdout + stderr).trimEnd().split('\n') };
}

test('shows the commands, and fails with an actor that is not in the manifest', () => {
  expect(simulate('--set', 'times=1', '--keyword', 'mcp.ffLamp=1,0')).toEqual({
    status: 1,
    lines: [
      '  Lamp 1,0',
      '> mcp ff_on',
      '  wait 1 s',
      '> tcc ping',
      'Stopped: tcc is not in the actors of the manifest',
    ],
  });
});

test('stops when a command fails, or if the user asks for it', () => {
  const { lines } = simulate('--fail', 'mcp ff_on');
  expect(lines.slice(1)).toEqual(['> mcp ff_on', 'Stopped: mcp ff_on failed']);
  expect(simulate('--stop-after', '2').lines.at(-1)).toBe(
    'Stopped: by the user'
  );
});

test('checks the parameters', () => {
  for (const value of ['times=0', 'times=1.5', 'times=', 'other=1']) {
    expect(simulate('--set', value).status, value).toBe(2);
  }
});
