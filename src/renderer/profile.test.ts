/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-23
 *  @Filename: profile.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { expect, it } from 'vite-plus/test';
import { completeProfile, getNewPort } from './profile';

it('completes the profiles saved before there were several types of servers', () => {
  const saved = {
    observatory: 'LCO',
    user: 'me',
    host: 'somewhere',
    port: 1234,
    virtualHost: '/sdss',
  };
  expect(completeProfile(saved)).toEqual({
    ...saved,
    serverType: 'rabbitmq',
    program: '',
    httpHost: 'somewhere',
    httpPort: 80,
  });
});

it('changes the port with the type of server only if it is the default', () => {
  expect(getNewPort(5672, 'rabbitmq', 'tron')).toBe(9877);
  expect(getNewPort(9877, 'tron', 'rabbitmq')).toBe(5672);
  expect(getNewPort(9877, 'rabbitmq', 'tron')).toBe(9877);
  expect(getNewPort(1234, 'rabbitmq', 'tron')).toBe(1234);
});
