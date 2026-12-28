/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: actorVersions.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Keyword } from 'renderer/api';
import { getString, getStrings } from 'renderer/keywords';

interface VersionKeyword {
  keyword: string;
  /** What it is the version of, if it is not the actor. */
  component?: string;
  /** The camera that sent it, for the keywords that fliswarm forwards. */
  camera?: string;
}

/** The names of the cameras in fliswarm, at both observatories. See `fliswarm.yaml`. */
const CAMERAS = ['gfa1', 'gfa2', 'gfa3', 'gfa4', 'gfa5', 'gfa6', 'fvc'];

const FLISWARM_VERSION = 'fliswarm.version';

/** Those that do not only have `<actor>.version`. */
const KEYWORDS: Record<string, VersionKeyword[]> = {
  boss: [
    { keyword: 'boss.version' },
    { keyword: 'boss.specMechVersion', component: 'specMech' },
  ],
  cherno: [
    { keyword: 'cherno.version' },
    { keyword: 'cherno.coordio_version', component: 'coordio' },
    {
      keyword: 'cherno.fps_calibrations_version',
      component: 'fps_calibrations',
    },
    { keyword: 'cherno.astrometrynet_version', component: 'astrometry.net' },
  ],
  fliswarm: [
    { keyword: FLISWARM_VERSION },
    ...CAMERAS.map((camera) => ({
      keyword: FLISWARM_VERSION,
      component: `${camera.toUpperCase()} flicamera`,
      camera,
    })),
  ],
  jaeger: [
    { keyword: 'jaeger.version' },
    { keyword: 'jaeger.kaiju_version', component: 'kaiju' },
    { keyword: 'jaeger.coordio_version', component: 'coordio' },
    {
      keyword: 'jaeger.fps_calibrations_version',
      component: 'fps_calibrations',
    },
  ],
  lcotcc: [{ keyword: 'lcotcc.Version' }],
  mcp: [
    { keyword: 'mcp.mcpVersion' },
    { keyword: 'mcp.plcVersion', component: 'PLC' },
    { keyword: 'mcp.azFiducialVersion', component: 'Azimuth fiducials' },
    { keyword: 'mcp.altFiducialVersion', component: 'Altitude fiducials' },
    { keyword: 'mcp.rotFiducialVersion', component: 'Rotator fiducials' },
  ],
  tcc: [{ keyword: 'tcc.Version' }],
  yao: [
    { keyword: 'yao.version' },
    { keyword: 'yao.specMech_version', component: 'specMech' },
  ],
};

/** They do not have a command to get their version. */
const WITHOUT_VERSION = ['apogee', 'apogeebpr', 'apogeecal'];

const COMMANDS: Record<string, string> = {
  tcc: 'show version',
  lcotcc: 'show version',
};

/** The command that asks the cameras, which is sent in addition to that of fliswarm. */
export const CAMERAS_COMMAND = 'fliswarm talk version';

/** These have to be the same in all the actors, or cameras, that use them. */
const SHARED = ['coordio', 'fps_calibrations', 'flicamera'];

export interface VersionRow extends VersionKeyword {
  /** It is the keyword, except for the cameras, which share one. */
  id: string;
  actor: string;
}

/** The last value for each row, by its `id`. */
type RowValues = Readonly<Record<string, Keyword | undefined>>;

function getCameraId(camera: string) {
  return `${FLISWARM_VERSION}.${camera}`;
}

export function getVersionRows(actors: readonly string[]): VersionRow[] {
  return actors
    .filter((actor) => !WITHOUT_VERSION.includes(actor))
    .flatMap((actor) =>
      (KEYWORDS[actor] ?? [{ keyword: `${actor}.version` }]).map((row) => ({
        id: row.camera ? getCameraId(row.camera) : row.keyword,
        actor,
        ...row,
      }))
    );
}

/** The commands that ask for the versions, for each actor and for the cameras. */
export function getVersionCommands(actors: readonly string[]) {
  const commands = new Map(
    actors
      .filter((actor) => !WITHOUT_VERSION.includes(actor))
      .map((actor) => [actor, `${actor} ${COMMANDS[actor] ?? 'version'}`])
  );
  if (actors.includes('fliswarm')) {
    commands.set(CAMERAS_COMMAND, CAMERAS_COMMAND);
  }
  return commands;
}

/**
 * Separates the version of fliswarm from those of the cameras. It forwards what they send
 * with their name first (`process_message` in `device.py`), so all of them are in
 * `fliswarm.version`. `history` has the last value for each one, oldest first.
 */
export function getRowValues(
  keywords: RowValues,
  history: readonly Keyword[]
): RowValues {
  const last = keywords[FLISWARM_VERSION];
  const values: Record<string, Keyword | undefined> = {
    ...keywords,
    [FLISWARM_VERSION]: undefined,
  };
  // The last one can be a copy sent by the hub, which is not in the history.
  for (const keyword of last ? [...history, last] : history) {
    if (keyword.values.length > 1) {
      const id = getCameraId(getString(keyword) ?? '');
      values[id] = { ...keyword, values: keyword.values.slice(1) };
    } else {
      values[FLISWARM_VERSION] = keyword;
    }
  }
  return values;
}

export function getVersion(keyword: Keyword | undefined) {
  return getStrings(keyword).filter(Boolean).join(', ') || undefined;
}

/** What has to have the same version everywhere, if the row is one of those. */
export function getSharedComponent({ component, camera }: VersionRow) {
  const name = camera ? 'flicamera' : component;
  return SHARED.find((shared) => shared === name);
}

/** The shared components that do not have the same version in all the rows. */
export function getMismatches(rows: readonly VersionRow[], values: RowValues) {
  return SHARED.filter((component) => {
    const versions = rows
      .filter((row) => getSharedComponent(row) === component)
      .map((row) => getVersion(values[row.id]))
      .filter((version) => version !== undefined);
    return new Set(versions).size > 1;
  });
}

/** The versions that are known, one per line, to paste them somewhere else. */
export function formatVersions(
  rows: readonly VersionRow[],
  values: RowValues,
  boson: string
) {
  const lines = rows.flatMap(({ id, actor, component }) => {
    const version = getVersion(values[id]);
    if (!version) return [];
    return `${component ? `${actor} (${component})` : actor}: ${version}`;
  });
  return [...(boson ? [`boson: ${boson}`] : []), ...lines].join('\n');
}
