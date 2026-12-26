/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: commands.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { expect, it } from 'vite-plus/test';
import { getAxesCommand, getExposeCommand, getGuideCommand } from './commands';

it('guides and exposes', () => {
  expect(getGuideCommand('15')).toBe('cherno guide -t 15');
  expect(getGuideCommand(' 7.5 ')).toBe('cherno guide -t 7.5');
  expect(getExposeCommand('10')).toBe('fliswarm talk -c gfa expose 10');
});

it('sets the axes', () => {
  expect(getAxesCommand(['ra', 'dec'])).toBe('cherno set axes ra dec');
  expect(getAxesCommand([])).toBe('cherno set axes');
});
