/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: create-interlocks.mjs
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// Creates the description of the interlocks at APO used by the interlocks and MCP windows
// from a copy of https://github.com/sdss/STUI. Run it when the logic of the PLC changes:
//
//   node scripts/create-interlocks.mjs <path to STUI>

import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const DIRECTORY = 'BuildForMac/assets/plc/etc';
const OUTPUT = new URL('../src/renderer/plc/logic.json', import.meta.url);

/** Results that STUI defines only to ignore, or not, a part of the logic. */
const CONSTANTS = new Map([
  ['true', true],
  ['false', false],
  ['bypass', true],
  ['permit_timed_out', true],
  ['glentek_is_on', true],
]);

/**
 * The bit with this name tells if the petals are commanded to open, and the result with
 * the same name if they could. They need to be different.
 */
const RENAMED = new Map([['ff_screen_open_pmt', 'ff_screen_open_ok']]);

/** Better than those in STUI, or missing there. */
const DESCRIPTIONS = {
  alt_mtr1_perm: 'Altitude motor 1 permit',
  alt_mtr2_perm: 'Altitude motor 2 permit',
  alt_mtr_iv_good: 'Altitude motor IV good',
  altitude: 'The altitude axis can move',
  az_mtr1_perm: 'Azimuth motor 1 permit',
  az_mtr2_perm: 'Azimuth motor 2 permit',
  az_mtr_iv_good: 'Azimuth motor IV good',
  az_plc_tmp1: 'Brake, clamp, motors, and petals are ready for azimuth',
  azimuth: 'The azimuth axis can move',
  bldg_ok_alt: 'The building allows moving in altitude',
  bldg_ok_az: 'The building allows moving in azimuth',
  ff_screen_open_ok: 'The flat field petals can open',
  glenteks: 'The MCP is running, or its watchdog is bypassed',
  instrument_changes: 'The instrument can be changed',
  rot_inst_chg_a: 'Rotator at the instrument change position, first switch',
  rot_inst_chg_b: 'Rotator at the instrument change position, second switch',
  rot_mtr_iv_good: 'Rotator motor IV good',
  rot_mtr_perm: 'Rotator motor permit',
  rotator: 'The rotator can move',
  sad_latch1_cls: 'Saddle latch 1 closed status',
  wind_alt_fault: 'Windscreen altitude amplifier fault',
  wind_alt_mtr_perm: 'Windscreen altitude motor permit',
  wind_alt_ready: 'Windscreen altitude amplifier is ready',
  wind_az_fault: 'Windscreen azimuth amplifier fault',
  wind_az_mtr_perm: 'Windscreen azimuth motor permit',
  wind_az_ready: 'Windscreen azimuth amplifiers are ready',
};

/** The parts of the logic that are shown, with everything that they need. */
const TARGETS = [
  'azimuth',
  'altitude',
  'rotator',
  'instrument_changes',
  'ff_screen_open_ok',
  'audio_warning_1',
];

/** The words that the MCP sends, in `send_ipsdss`. */
const WORDS = [
  ...Array.from({ length: 16 }, (_, i) => `ab_I1_L${i}`),
  ...[2, 6, 7, 8, 9, 10].map((i) => `ab_I${i}_L0`),
  ...[1, 5, 6, 9, 10, 14].map((i) => `ab_O1_L${i}`),
  ...[2, 11, 12].map((i) => `ab_O${i}_L0`),
];

/** The bits, from the addresses in the PLC. */
function readBits(path) {
  const bits = new Map();
  for (const line of readFileSync(path, 'latin1').split(/\r?\n/)) {
    // For example, `I:9.0/2`, `O:1.29/15`, or `B3:6/10`.
    const match = /^(?:([IO]):(\d+)\.(\d+)|(B\d+):(\d+))\/(\d+),/.exec(line);
    if (!match) continue;
    const file = match[1] ? `${match[1]}${match[2]}` : match[4];
    const word = Number(match[3] ?? match[5]);
    const [, , name, ...rest] = line.split(',');
    if (!name) continue;
    // Each keyword has two words, with the first one in the upper half (see `swap_32s`
    // in the code of the MCP). In actorkeys some of them are in the wrong half.
    const position = Number(match[6]) + (word % 2 === 0 ? 16 : 0);
    const description = rest
      .slice(0, 5)
      .map((text) => text.replaceAll('"', '').trim())
      .filter(Boolean)
      .join(' ')
      .replace(/\bthen\b/g, 'than')
      .replace(/\.$/, '');
    bits.set(name.toLowerCase(), {
      keyword: `ab_${file}_L${Math.floor(word / 2)}`,
      bit: position,
      description,
    });
  }
  return bits;
}

/** Reads `[AND a [NOT b]]` as `['and', 'a', ['not', 'b']]`. */
function parseLogic(tokens) {
  const token = tokens.shift();
  if (token !== '[') return token;
  const logic = [tokens.shift().toLowerCase()];
  while (tokens[0] !== ']') {
    if (tokens.length === 0) throw new Error('missing ]');
    logic.push(parseLogic(tokens));
  }
  tokens.shift();
  return logic;
}

/** Removes the constants, and joins the gates that are inside others of the same type. */
function simplify(logic) {
  if (typeof logic === 'string') return CONSTANTS.get(logic) ?? logic;
  const [gate, ...rest] = logic;
  const inputs = rest.map(simplify);

  if (gate === 'not') {
    const [input] = inputs;
    return typeof input === 'boolean' ? !input : ['not', input];
  }
  if (gate !== 'and' && gate !== 'or') throw new Error(`unknown gate ${gate}`);

  // `true` does not change an AND, and `false` an OR.
  const neutral = gate === 'and';
  if (inputs.includes(!neutral)) return !neutral;
  const remaining = inputs
    .filter((input) => input !== neutral)
    .flatMap((input) =>
      Array.isArray(input) && input[0] === gate ? input.slice(1) : [input]
    );
  if (remaining.length === 0) return neutral;
  return remaining.length === 1 ? remaining[0] : [gate, ...remaining];
}

function readResults(paths) {
  const text = paths
    .map((path) => readFileSync(path, 'latin1'))
    .join('\n')
    .replace(/^\s*#.*$/gm, '')
    .replace(
      /^loop (\w+) (\d+) (\d+) \{\n([\s\S]*?)\n\}/gm,
      (_, variable, start, end, body) =>
        Array.from({ length: Number(end) - Number(start) }, (_item, index) =>
          body
            .replaceAll(`\${${variable}}`, `${Number(start) + index}`)
            .replaceAll(`$${variable}`, `${Number(start) + index}`)
        ).join('\n')
    )
    .replace(/\\\n/g, ' ');

  const results = new Map();
  const add = (name, logic, description = '') => {
    const newName = RENAMED.get(name) ?? name;
    results.set(newName, {
      // Some are only the revision of a drawing.
      description: /\brev \w$/.test(description) ? '' : description,
      logic: simplify(logic),
    });
  };
  const tokenize = (line) => line.match(/"[^"]*"|\[|\]|[^\s[\]"]+/g) ?? [];

  for (const [, command, rest] of text.matchAll(
    /^[ \t]*(RESULT|BIGAND|BIGOR|EQUIV)[ \t]+([\s\S]*?)(?=\n[ \t]*(?:[A-Z_]{4,}|[a-z]+)[ \t]|\n\n|$(?![\s\S]))/gm
  )) {
    const tokens = tokenize(rest);
    if (command === 'RESULT') {
      const name = tokens.shift().replaceAll('"', '');
      if (CONSTANTS.has(name)) continue;
      const logic = parseLogic(tokens);
      const description = tokens[0]?.startsWith('"')
        ? tokens[0].slice(1, -1).trim()
        : undefined;
      add(name, logic, description);
    } else if (command === 'EQUIV') {
      add(tokens[0], tokens[1]);
    } else {
      const names = tokens.filter(
        (token) => token !== 'keydisplays' && !token.startsWith('"')
      );
      const [name, ...inputs] = names;
      add(name, [command === 'BIGAND' ? 'and' : 'or', ...inputs]);
    }
  }
  return results;
}

const root = process.argv[2];
if (!root) throw new Error('the path to STUI is missing');

const allBits = new Map([
  ...readBits(join(root, DIRECTORY, 'sdss.csv')),
  ...readBits(join(root, DIRECTORY, 'extra.csv')),
]);
const allResults = readResults(
  ['interlocks.tcl', 'instrumentInterlocks.tcl'].map((name) =>
    join(root, DIRECTORY, name)
  )
);

const results = {};
const names = new Set(
  [...allBits]
    .filter(([name, { keyword }]) => {
      const isSpare = /spare|^rack_\d/.test(name);
      return WORDS.includes(keyword) && !isSpare;
    })
    .map(([name]) => name)
);

function addResult(name) {
  if (name in results) return;
  const result = allResults.get(name);
  // The MCP may also send its value.
  if (allBits.has(name)) names.add(name);
  if (!result) {
    if (!allBits.has(name)) throw new Error(`${name} is not known`);
    return;
  }
  results[name] = result;
  const visit = (logic) => {
    if (typeof logic === 'string') addResult(logic);
    else if (Array.isArray(logic)) logic.slice(1).forEach(visit);
    else throw new Error(`${name} is always ${logic}`);
  };
  visit(result.logic);
}
TARGETS.forEach(addResult);

for (const [name, description] of Object.entries(DESCRIPTIONS)) {
  if (name in results) results[name].description = description;
  else if (names.has(name)) allBits.get(name).description = description;
  else throw new Error(`${name} is not used`);
}

const version = execFileSync(
  'git',
  ['-C', root, 'log', '-1', '--format=%cs (%h)'],
  { encoding: 'utf8' }
).trim();

// One element per line, so that the changes are easy to review.
const toLines = (object) =>
  Object.keys(object)
    .sort()
    .map((name) => `    "${name}": ${JSON.stringify(object[name])}`)
    .join(',\n');
const bits = Object.fromEntries(
  [...names].map((name) => [name, allBits.get(name)]).filter(([, bit]) => bit)
);
writeFileSync(
  OUTPUT,
  `{\n  "version": ${JSON.stringify(version)},\n  "bits": {\n${toLines(bits)}\n  },\n  "results": {\n${toLines(results)}\n  }\n}\n`
);
console.log(
  Object.keys(bits).length,
  'bits and',
  Object.keys(results).length,
  'results'
);
