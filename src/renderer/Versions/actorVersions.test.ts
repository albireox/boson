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

const ACTORS = ['apogeebpr', 'cherno', 'hal', 'jaeger', 'tcc'];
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
  expect(names).not.toContain('apogeebpr.version');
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

it('formats them as text', () => {
  const keywords = {
    'hal.version': keyword('1.0.0'),
    'jaeger.kaiju_version': keyword('2.0.0'),
  };
  expect(formatVersions(ROWS, keywords, '0.8.0')).toBe(
    'boson: 0.8.0\nhal: 1.0.0\njaeger (kaiju): 2.0.0'
  );
});
