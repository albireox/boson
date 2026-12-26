/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: userList.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Keyword } from 'renderer/api';
import { getString, getStrings } from 'renderer/keywords';

export interface User {
  /** Unique name, `<program>.<name>`. */
  id: string;
  program: string;
  name: string;
  /** The application that they use, with the version. Empty if not known. */
  client: string;
  platform: string;
}

/**
 * The users that are connected, by name. `users` has their names, and `info` one keyword
 * for each time that the details of a user were received, oldest first:
 * `name, client, version, platform, IP, host`.
 */
export function getUsers(
  users: Keyword | undefined,
  info: readonly Keyword[]
): User[] {
  const details = new Map(info.map((item) => [getString(item, 0), item]));

  return [...new Set(getStrings(users).filter(Boolean))]
    .map((id) => {
      const detail = (index: number) => {
        const value = getString(details.get(id), index) ?? '';
        return value === 'unknown' ? '' : value;
      };
      const dot = id.indexOf('.');
      return {
        id,
        program: dot < 0 ? '' : id.slice(0, dot),
        name: id.slice(dot + 1),
        client: [detail(1), detail(2)].filter(Boolean).join(' '),
        platform: detail(3),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
}
