/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2027-01-01
 *  @Filename: commands.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import {
  FVC_STATUS_COMMANDS,
  GFA_STATUS_COMMANDS,
  STATUS_COMMANDS,
} from './commands';

describe('status commands', () => {
  it('updates each section', () => {
    expect(GFA_STATUS_COMMANDS).toEqual([
      'fliswarm talk -c gfa status',
      'jaeger ieb status',
    ]);
    expect(FVC_STATUS_COMMANDS).toEqual([
      'jaeger fvc status',
      'fliswarm status',
    ]);
  });

  it('updates everything', () => {
    expect(STATUS_COMMANDS).toEqual([
      'jaeger status',
      'fliswarm talk status',
      'jaeger fvc status',
      'fliswarm status',
    ]);
  });
});
