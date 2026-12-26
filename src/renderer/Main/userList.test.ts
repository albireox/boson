/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: userList.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { expect, it } from 'vite-plus/test';
import type { Keyword } from 'renderer/api';
import { getUsers } from './userList';

const keyword = (...values: unknown[]): Keyword => ({
  id: 1,
  date: 1,
  name: 'hub.user',
  values,
  commander: null,
  code: 'i',
});

it('lists the users that are connected', () => {
  const info = [
    keyword('APO.Jose', 'TUI', '1.0', 'old', '::1', 'a'),
    keyword('APO.Gone', 'boson', '0.8', 'macos', '::1', 'b'),
    keyword('APO.Jose', 'boson', '0.8', 'macos', '::1', 'a'),
    keyword('LCO.Jose', 'unknown', 'unknown', 'unknown', '::1', 'a'),
    keyword(),
  ];
  const users = keyword('LCO.Jose', 'APO.Jose', 'APO.Ana_2', 'APO.Jose', '');

  expect(getUsers(users, info)).toEqual([
    // Without details.
    {
      id: 'APO.Ana_2',
      program: 'APO',
      name: 'Ana_2',
      client: '',
      platform: '',
    },
    {
      id: 'APO.Jose',
      program: 'APO',
      name: 'Jose',
      client: 'boson 0.8',
      platform: 'macos',
    },
    { id: 'LCO.Jose', program: 'LCO', name: 'Jose', client: '', platform: '' },
  ]);
  expect(getUsers(undefined, info)).toEqual([]);
});
