/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: actorVersions.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Keyword } from 'renderer/api';
import { expect, it } from 'vite-plus/test';
import {
  formatVersions,
  getMismatches,
  getRowValues,
  getVersion,
  getVersionCommands,
  getVersionRows,
} from './actorVersions';

const keyword = (...values: unknown[]): Keyword => ({
  id: 1,
  date: 1000,
  name: 'a.version',
  values,
  commander: null,
  code: 'i',
});

const ACTORS = [
  'apogee',
  'apogeebpr',
  'apogeecal',
  'cherno',
  'hal',
  'jaeger',
  'tcc',
];
const ROWS = getVersionRows(ACTORS);

it('asks for the versions', () => {
  expect([...getVersionCommands(ACTORS).values()]).toEqual([
    'cherno version',
    'hal version',
    'jaeger version',
    'tcc show version',
  ]);
});

it('knows the keywords of each actor', () => {
  const names = ROWS.map((row) => row.keyword);
  expect(names).toContain('hal.version');
  expect(names).toContain('tcc.Version');
  expect(names).toContain('jaeger.kaiju_version');
  for (const actor of ['apogee', 'apogeebpr', 'apogeecal']) {
    expect(names).not.toContain(`${actor}.version`);
  }
});

it('reads the versions', () => {
  expect(getVersion(keyword('1.2.3'))).toBe('1.2.3');
  expect(getVersion(keyword(3.1))).toBe('3.1');
  expect(getVersion(keyword())).toBeUndefined();
  expect(getVersion(undefined)).toBeUndefined();
});

it('finds the components with different versions', () => {
  const keywords = {
    'jaeger.coordio_version': keyword('1.0.0'),
    'cherno.coordio_version': keyword('1.1.0'),
    'jaeger.fps_calibrations_version': keyword('2.0.0'),
    'cherno.fps_calibrations_version': keyword('2.0.0'),
  };
  expect(getMismatches(ROWS, keywords)).toEqual(['coordio']);
  // Only one of them is known.
  expect(
    getMismatches(ROWS, { 'jaeger.coordio_version': keyword('1.0.0') })
  ).toEqual([]);
});

it('asks fliswarm and the cameras', () => {
  expect([...getVersionCommands(['fliswarm']).values()]).toEqual([
    'fliswarm version',
    'fliswarm talk version',
  ]);
});

it('separates the version of fliswarm from those of the cameras', () => {
  const rows = getVersionRows(['fliswarm']);
  expect(new Set(rows.map(({ id }) => id)).size).toBe(8);
  const getText = (last: Keyword | undefined, history: Keyword[]) =>
    formatVersions(
      rows,
      getRowValues({ 'fliswarm.version': last }, history),
      ''
    );

  const gfa1 = keyword('gfa1', '0.8.0');
  const gfa5 = keyword('gfa5', '0.8.0');
  expect(getText(gfa5, [keyword('0.6.0'), keyword('0.7.0'), gfa1, gfa5])).toBe(
    'fliswarm: 0.7.0\nfliswarm (GFA1 flicamera): 0.8.0\nfliswarm (GFA5 flicamera): 0.8.0'
  );
  // Copies of the hub, which are not in the history.
  expect(getText(gfa5, [])).toBe('fliswarm (GFA5 flicamera): 0.8.0');
  expect(getText(keyword('0.7.0'), [])).toBe('fliswarm: 0.7.0');
  expect(getText(undefined, [])).toBe('');
});

it('finds the cameras with different versions', () => {
  const rows = getVersionRows(['fliswarm']);
  const getCameraMismatches = (version: string) =>
    getMismatches(
      rows,
      getRowValues({}, [
        keyword('0.7.0'),
        keyword('gfa1', '0.8.0'),
        keyword('fvc', version),
      ])
    );
  expect(getCameraMismatches('0.8.0')).toEqual([]);
  expect(getCameraMismatches('0.7.3')).toEqual(['flicamera']);
});

it('formats them as text', () => {
  const keywords = {
    'hal.version': keyword('1.0.0'),
    'jaeger.kaiju_version': keyword('2.0.0'),
  };
  expect(formatVersions(ROWS, keywords, '0.8.0')).toBe(
    'boson: 0.8.0\nhal: 1.0.0\njaeger (kaiju): 2.0.0'
  );
});
