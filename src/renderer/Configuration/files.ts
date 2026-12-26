/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: files.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// The files with the configurations, created by `jaeger configuration describe --save`. See
// `configuration.py`, in the commands of jaeger.

import type { Keyword } from 'renderer/api';
import { getConfigurationId } from 'renderer/fpsStatus';
import { getString } from 'renderer/keywords';

/** Creates the file of the configuration that is loaded, or replaces it. */
export const SAVE_COMMAND = 'jaeger configuration describe --save';

/** `fps.configuration_json_path` in jaeger, which is the same at both observatories. */
const DIRECTORY = '/data/logs/jaeger/configurations';

const DAY = 86_400_000;
/** The MJD of the UNIX epoch. */
const UNIX_MJD = 40_587;

/** The number of the night. See `get_sjd` in sdsstools. */
export function getSjd(observatory: string, date: number) {
  const offset = observatory === 'LCO' ? 0.4 : 0.3;
  return Math.floor(date / DAY + UNIX_MJD + offset);
}

/** The configuration of a file, from its name. */
export function getIdFromPath(path: string | undefined) {
  const match = /\/configuration-(\d+)\.json$/.exec(path ?? '');
  return match ? Number(match[1]) : undefined;
}

/**
 * The configuration that is loaded, from `jaeger.configuration_loaded` or, if it was sent
 * later, from the name of the last file. The first one is not known with RabbitMQ until a
 * configuration is loaded. `null` if the last one is not in the database.
 */
export function getLoadedId(
  loaded: Keyword | undefined,
  file: Keyword | undefined
) {
  const fileId = getIdFromPath(getString(file));
  if (fileId !== undefined && (file?.id ?? 0) > (loaded?.id ?? 0)) {
    return fileId;
  }
  return loaded ? (getConfigurationId(loaded) ?? null) : undefined;
}

/**
 * Where the file of a configuration can be: in the last path that jaeger sent, if it is
 * the one of this configuration, or in the directory of this night. The night is the one in
 * which the file was created, and not when the configuration was loaded.
 */
export function getPaths(
  id: number,
  lastPath: string | undefined,
  observatory: string,
  now: number
) {
  const sjd = getSjd(observatory, now);
  const paths = [`${DIRECTORY}/${sjd}/configuration-${id}.json`];
  if (lastPath && getIdFromPath(lastPath) === id) paths.unshift(lastPath);
  return [...new Set(paths)];
}
