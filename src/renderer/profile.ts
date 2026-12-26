/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-23
 *  @Filename: profile.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { ConnectionSettings, ServerType } from 'renderer/api';

/** The exchange is the same for all the profiles. */
export type Profile = Omit<ConnectionSettings, 'exchange'>;

export const SERVER_NAMES: Record<ServerType, string> = {
  rabbitmq: 'RabbitMQ',
  tron: 'Tron',
};

const DEFAULT_PORTS: Record<ServerType, number> = {
  rabbitmq: 5672,
  tron: 9877,
};

export const NEW_PROFILE: Profile = {
  serverType: 'rabbitmq',
  observatory: 'APO',
  user: '',
  host: '',
  port: DEFAULT_PORTS.rabbitmq,
  virtualHost: '/',
  program: '',
  httpHost: '',
  httpPort: 80,
};

/** Adds the values that are missing because the server or an older boson do not use them. */
export function completeProfile(profile: Partial<Profile>): Profile {
  // The web server is usually in the same computer.
  const { host: httpHost = '' } = profile;
  return { ...NEW_PROFILE, httpHost, ...profile };
}

/** The port to use after changing the type of server. Keeps it if it is not the default. */
export function getNewPort(port: number, from: ServerType, to: ServerType) {
  return port === DEFAULT_PORTS[from] ? DEFAULT_PORTS[to] : port;
}
