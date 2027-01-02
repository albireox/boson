/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: ScriptRunner.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Script, ScriptContext } from 'boson-script';
import type { CommandResult } from 'renderer/api';
import { expect, test } from 'vite-plus/test';
import ScriptRunner from './ScriptRunner';

const DONE: CommandResult = {
  commandId: '1',
  succeeded: true,
  error: null,
  rejected: false,
};

function createRunner(send = () => Promise.resolve(DONE)) {
  const sent: string[] = [];
  const runner = new ScriptRunner({
    send: (command) => {
      sent.push(command);
      return send();
    },
    check: async (command) => {
      if (command.startsWith('mcp')) throw 'not allowed';
    },
    // The long ones never end.
    sleep: (duration) =>
      duration > 1000 ? new Promise(() => {}) : Promise.resolve(),
    getValues: () => [1, 2],
  });
  const run = (script: Script['run'], dryRun = false) =>
    runner.start({ run: script, keywords: ['tcc.axePos'] }, { a: 1 }, dryRun);
  const getTexts = () => runner.getState().messages.map(({ text }) => text);
  return { runner, sent, run, getTexts };
}

function createPending() {
  let resolve: (result: CommandResult) => void = () => {};
  const promise = new Promise<CommandResult>((onResolve) => {
    resolve = onResolve;
  });
  return { send: () => promise, resolve };
}

test('sends the commands in order', async () => {
  const { runner, sent, run, getTexts } = createRunner();
  await run(async ({ send, sleep, keyword, log }, { a }) => {
    await send('tcc one');
    await sleep(10);
    log(`${a} ${keyword('tcc.axePos').join()}`);
    await send('tcc two');
  });
  expect(sent).toEqual(['tcc one', 'tcc two']);
  expect(getTexts()).toEqual([
    'Started',
    'tcc one',
    '1 1,2',
    'tcc two',
    'Finished',
  ]);
  expect(runner.getState().state).toBe('idle');
});

test('does not send anything in a dry run', async () => {
  const { sent, run, getTexts } = createRunner();
  await run(({ send }) => send('tcc one'), true);
  expect(sent).toEqual([]);
  expect(getTexts()).toContain('tcc one');
});

test('a dry run stops if a command is not allowed', async () => {
  const { sent, run, getTexts } = createRunner();
  await run(async ({ send }) => {
    await send('mcp sem_take');
    await send('tcc one');
  }, true);
  expect(sent).toEqual([]);
  expect(getTexts()).not.toContain('tcc one');
  expect(getTexts().at(-1)).toBe('Stopped: not allowed');
});

test('stops if a command fails', async () => {
  for (const [error, expected] of [
    [null, 'Stopped: tcc one failed'],
    ['tcc is not connected', 'Stopped: tcc is not connected'],
  ] as const) {
    const { sent, run, getTexts } = createRunner(() =>
      Promise.resolve({ ...DONE, succeeded: false, error })
    );
    await run(async ({ send }) => {
      await send('tcc one');
      await send('tcc two');
    });
    expect(sent).toEqual(['tcc one']);
    expect(getTexts().at(-1)).toBe(expected);
  }
});

test('stops if a command is not allowed', async () => {
  // The errors of the back-end are text.
  const { run, getTexts } = createRunner(async () => {
    throw 'not allowed';
  });
  await run(({ send }) => send('mcp sem_take'));
  expect(getTexts().at(-1)).toBe('Stopped: not allowed');
});

test('waits for the last command when stopping', async () => {
  const { send: sendPending, resolve } = createPending();
  const { runner, sent, run, getTexts } = createRunner(sendPending);
  const finished = run(async ({ send }) => {
    await send('tcc one');
    await send('tcc two');
  });
  runner.stop('by the user');
  await Promise.resolve();
  expect(runner.getState().state).toBe('stopping');
  resolve(DONE);
  await finished;
  expect(sent).toEqual(['tcc one']);
  expect(getTexts().at(-1)).toBe('Stopped: by the user');
});

test('stops while it sleeps', async () => {
  const { runner, sent, run } = createRunner();
  const finished = run(async ({ send, sleep }) => {
    await sleep(1e6);
    await send('tcc one');
  });
  runner.stop('by the user');
  await finished;
  expect(sent).toEqual([]);
});

test('a script that ignores the errors cannot send more commands', async () => {
  const { runner, sent, run, getTexts } = createRunner();
  const finished = run(async ({ send, sleep }) => {
    await sleep(1e6).catch(() => {});
    await send('tcc one').catch(() => {});
  });
  runner.stop('by the user');
  await finished;
  expect(sent).toEqual([]);
  expect(getTexts().at(-1)).toBe('Stopped: by the user');
});

test('can stop without waiting, and sends nothing later', async () => {
  const { send: sendPending, resolve } = createPending();
  const { runner, sent, run, getTexts } = createRunner(sendPending);
  const finished = run(async ({ send }) => {
    await send('tcc one');
    await send('tcc two');
  });
  runner.stop('by the user');
  runner.stop('by the user');
  expect(runner.getState().state).toBe('idle');
  const messages = getTexts();
  resolve(DONE);
  await finished;
  expect(sent).toEqual(['tcc one']);
  expect(getTexts()).toEqual(messages);
});

test('sends nothing after the script finishes', async () => {
  const { sent, run } = createRunner();
  let context: ScriptContext | undefined;
  await run(async (value) => {
    context = value;
  });
  await expect(context?.send('tcc one')).rejects.toThrow('finished');
  expect(sent).toEqual([]);
});

test('runs only once at the same time', async () => {
  const { runner, run, getTexts } = createRunner();
  const first = run(({ sleep }) => sleep(1e6));
  await run(async () => {});
  expect(getTexts()).toEqual(['Started']);
  runner.stop('by the user');
  await first;
});

test('reads only the keywords of the script', async () => {
  const { run, getTexts } = createRunner();
  await run(async ({ keyword }) => {
    keyword('tcc.other');
  });
  expect(getTexts().at(-1)).toContain('tcc.other is not in the keywords');
});

test('reads only the settings of the script', async () => {
  const { runner, getTexts } = createRunner();
  const start = (name: string) =>
    runner.start(
      { run: async ({ setting, log }) => log(`${setting<number>(name) + 1}`) },
      {},
      false,
      { times: 2 }
    );
  await start('times');
  expect(getTexts()).toContain('3');
  await start('other');
  expect(getTexts().at(-1)).toBe(
    'Stopped: other is not in the settings of the script'
  );
});

test('highlights the lines of the parameters with text', async () => {
  const { runner, getTexts } = createRunner();
  const seen: unknown[] = [];
  const start = (script: Script['run']) =>
    runner.start(
      {
        run: script,
        parameters: {
          text: { type: 'text', label: 'Text', default: '' },
          other: { type: 'text', label: 'Other', default: '' },
          number: { label: 'Number', default: 1 },
        },
      },
      { text: 'a\nb', other: '', number: 1 },
      false
    );
  await start(async ({ highlightLine }) => {
    const highlight = (name: string, line: number | null) => {
      highlightLine(name, line);
      seen.push(runner.getState().lines);
    };
    highlight('text', 1);
    highlight('text', 2);
    highlight('other', 1);
    highlight('text', null);
  });
  expect(seen).toEqual([
    { text: 1 },
    { text: 2 },
    { text: 2, other: 1 },
    { other: 1 },
  ]);
  expect(getTexts().at(-1)).toBe('Finished');
  // Nothing is running any more.
  expect(runner.getState().lines).toEqual({});

  for (const [name, line, error] of [
    ['text', 0, 'text does not have a line 0'],
    ['text', 3, 'text does not have a line 3'],
    ['text', 1.5, 'text does not have a line 1.5'],
    ['number', 1, 'number is not a parameter with text'],
    ['missing', 1, 'missing is not a parameter with text'],
  ] as const) {
    await start(async ({ highlightLine }) => highlightLine(name, line));
    expect(getTexts().at(-1)).toBe(`Stopped: ${error}`);
  }
});

test('keeps the line highlighted while it waits for the last command', async () => {
  const { send: sendPending, resolve } = createPending();
  const { runner } = createRunner(sendPending);
  const finished = runner.start(
    {
      parameters: { text: { type: 'text', label: 'Text', default: '' } },
      run: async ({ send, highlightLine }) => {
        highlightLine('text', 1);
        await send('tcc one');
      },
    },
    { text: 'tcc one' },
    false
  );
  runner.stop('by the user');
  await Promise.resolve();
  expect(runner.getState()).toMatchObject({
    state: 'stopping',
    lines: { text: 1 },
  });
  resolve(DONE);
  await finished;
  expect(runner.getState().lines).toEqual({});
});
