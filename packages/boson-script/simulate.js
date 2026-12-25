#!/usr/bin/env node
/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: simulate.js
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// Runs a script that has been built without boson, and shows the commands that it would
// send. Nothing is sent and the waits are immediate. It does not know which commands boson
// allows, only the actors in the manifest: the dry run in boson checks the rest.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { runInThisContext } from 'node:vm';

const USAGE = `Usage: simulate.js <dist> [options]

  --set <name>=<value>         Value of a parameter, instead of its default
  --keyword <name>=<values>    Values of a keyword, as JSON separated by commas
  --fail <command>             Make this command fail
  --stop-after <number>        Press Stop during this command, counting from 1
  --dry-run                    Set dryRun for the script`;

/** To finish the loops that wait for something that does not happen here. */
const MAX_STEPS = 10000;

function split(text) {
  const position = text.indexOf('=');
  if (position < 1) throw new Error(`${text} must be <name>=<value>`);
  return [text.slice(0, position), text.slice(position + 1)];
}

function getParameters(script, changes) {
  const parameters = script.parameters ?? {};
  for (const name of changes.keys()) {
    if (!(name in parameters)) throw new Error(`there is no parameter ${name}`);
  }
  return Object.fromEntries(
    Object.entries(parameters).map(([name, options]) => {
      const { min = -Infinity, max = Infinity, integer = false } = options;
      const text = changes.get(name) ?? String(options.default);
      const value = Number(text);
      if (
        text.trim() === '' ||
        !Number.isFinite(value) ||
        value < min ||
        value > max ||
        (integer && !Number.isInteger(value))
      ) {
        throw new Error(`${text} is not a valid value for ${name}`);
      }
      return [name, value];
    })
  );
}

function loadScript(directory) {
  const Component = () => null;
  globalThis.bosonHost = {
    react: {},
    jsxRuntime: { jsx: Component, jsxs: Component, Fragment: 'Fragment' },
    api: {
      defineScript: (script) => script,
      useKeyword: () => [],
      Panel: Component,
      Field: Component,
      Value: Component,
    },
  };
  const file = join(directory, 'index.js');
  runInThisContext(readFileSync(file, 'utf8'), { filename: file });
  const script = globalThis.bosonScript?.default;
  if (typeof script?.run !== 'function') {
    throw new Error('index.js does not export a script by default');
  }
  return script;
}

async function simulate(directory, options) {
  const manifest = JSON.parse(
    readFileSync(join(directory, 'manifest.json'), 'utf8')
  );
  const script = loadScript(directory);
  const parameters = getParameters(script, new Map(options.set.map(split)));
  const keywords = new Map(
    options.keyword.map(split).map(([name, values]) => {
      return [name, JSON.parse(`[${values}]`)];
    })
  );
  const stopAfter = Number(options['stop-after'] ?? Infinity);

  let sent = 0;
  let steps = 0;
  let reason = null;
  const check = () => {
    if (reason !== null) throw new Error(reason);
  };
  const step = () => {
    check();
    steps += 1;
    if (steps > MAX_STEPS) {
      reason = `more than ${MAX_STEPS} steps, probably an endless loop`;
      check();
    }
  };

  const context = {
    dryRun: options['dry-run'],
    send: async (command) => {
      step();
      const actor = command.trim().split(/\s+/)[0];
      console.log(`> ${command}`);
      if (!(manifest.actors ?? []).includes(actor)) {
        throw new Error(`${actor} is not in the actors of the manifest`);
      }
      sent += 1;
      if (sent === stopAfter) reason = 'by the user';
      check();
      if (options.fail.includes(command)) throw new Error(`${command} failed`);
    },
    sleep: async (duration) => {
      step();
      if (!Number.isFinite(duration) || duration < 0) {
        throw new Error(`cannot wait ${duration} ms`);
      }
      console.log(`  wait ${duration / 1000} s`);
    },
    keyword: (name) => {
      check();
      if (!script.keywords?.includes(name)) {
        throw new Error(`${name} is not in the keywords of the script`);
      }
      return keywords.get(name) ?? [];
    },
    log: (message) => {
      check();
      console.log(`  ${message}`);
    },
  };

  let error = null;
  try {
    await script.run(context, parameters);
  } catch (problem) {
    error = problem instanceof Error ? problem.message : String(problem);
  }
  // As in boson, the script may have ignored that it had to stop.
  error = reason ?? error;
  reason ??= 'the script has finished';
  console.log(error === null ? 'Finished' : `Stopped: ${error}`);
  return error === null;
}

try {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      set: { type: 'string', multiple: true, default: [] },
      keyword: { type: 'string', multiple: true, default: [] },
      fail: { type: 'string', multiple: true, default: [] },
      'stop-after': { type: 'string' },
      'dry-run': { type: 'boolean', default: false },
    },
  });
  if (positionals.length !== 1) throw new Error(USAGE);
  if (!(await simulate(positionals[0], values))) process.exitCode = 1;
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 2;
}
