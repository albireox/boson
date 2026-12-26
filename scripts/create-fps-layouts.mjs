/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: create-fps-layouts.mjs
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// Creates the layouts of the FPS used by the FPS window from a copy of
// https://github.com/sdss/fps_calibrations. Run it when positioners are replaced:
//
//   node scripts/create-fps-layouts.mjs <path to fps_calibrations>

import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const CALIBRATIONS = {
  APO: 'apo/wok_calibs/sloanFlatCMM',
  LCO: 'lco/wok_calibs/duPontFlatCMM',
};
const OUTPUT = new URL('../src/renderer/Fps/layouts/', import.meta.url);

/** The files do not have quoted values. */
function readTable(path) {
  const [header, ...lines] = readFileSync(path, 'utf8').trim().split(/\r?\n/);
  const names = header.split(',');
  return lines.map((line) => {
    const values = line.split(',');
    return Object.fromEntries(names.map((name, i) => [name, values[i]]));
  });
}

/** 10 microns, or 0.01 degrees, is more than enough for a diagram. */
function toNumber(value) {
  const number = Number(value);
  if (!value || !Number.isFinite(number)) {
    throw new Error(`"${value}" is not a number`);
  }
  return Math.round(number * 100) / 100;
}

function createLayout(directory, version) {
  const read = (name) => readTable(join(directory, `${name}.csv`));
  const byHole = (rows) => new Map(rows.map((row) => [row.holeID, row]));
  const holes = byHole(read('wokCoords'));
  const assignments = byHole(read('fiberAssignments'));

  const positioners = read('positionerTable').map((row) => {
    const hole = holes.get(row.holeID);
    const assignment = assignments.get(row.holeID);
    if (!hole || !assignment) throw new Error(`${row.holeID} is missing`);
    return {
      id: Number(row.positionerID),
      hole: row.holeID,
      x: toNumber(hole.xWok),
      y: toNumber(hole.yWok),
      sextant: Number(assignment.Sextant),
      apogee: hole.holeType.includes('Apogee'),
      alphaOffset: toNumber(row.alphaOffset),
      betaOffset: toNumber(row.betaOffset),
    };
  });
  const fiducials = read('fiducialCoords').map((row) => ({
    id: row.id,
    hole: row.holeID,
    x: toNumber(row.xWok),
    y: toNumber(row.yWok),
  }));
  const gfas = read('gfaCoords').map((row) => ({
    id: Number(row.id),
    x: toNumber(row.xWok),
    y: toNumber(row.yWok),
  }));

  return {
    version,
    positioners: positioners.sort((a, b) => a.id - b.id),
    fiducials,
    gfas,
  };
}

const root = process.argv[2];
if (!root) throw new Error('the path to fps_calibrations is missing');

const version = execFileSync(
  'git',
  ['-C', root, 'log', '-1', '--format=%cs (%h)'],
  { encoding: 'utf8' }
).trim();

for (const [observatory, directory] of Object.entries(CALIBRATIONS)) {
  const layout = createLayout(join(root, directory), version);
  // One element per line, so that the changes are easy to review.
  const lists = ['positioners', 'fiducials', 'gfas'].map((name) => {
    const lines = layout[name].map((item) => `    ${JSON.stringify(item)}`);
    return `  "${name}": [\n${lines.join(',\n')}\n  ]`;
  });
  writeFileSync(
    new URL(`${observatory}.json`, OUTPUT),
    `{\n  "version": ${JSON.stringify(version)},\n${lists.join(',\n')}\n}\n`
  );
  console.log(observatory, layout.positioners.length, 'positioners');
}
