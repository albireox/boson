/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: actorVersions.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Keyword } from 'renderer/api';
import { getStrings } from 'renderer/keywords';

interface VersionKeyword {
  keyword: string;
  /** What it is the version of, if it is not the actor. */
  component?: string;
}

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

/** It does not have a command to get its version. */
const WITHOUT_VERSION = ['apogeebpr'];

const COMMANDS: Record<string, string> = {
  tcc: 'show version',
  lcotcc: 'show version',
};

/** These have to be the same in all the actors that use them. */
const SHARED = ['coordio', 'fps_calibrations'];

export interface VersionRow {
  actor: string;
  component?: string;
  keyword: string;
}

export function getVersionRows(actors: readonly string[]): VersionRow[] {
  return actors
    .filter((actor) => !WITHOUT_VERSION.includes(actor))
    .flatMap((actor) =>
      (KEYWORDS[actor] ?? [{ keyword: `${actor}.version` }]).map((row) => ({
        actor,
        ...row,
      }))
    );
}

/** The commands that ask for the versions, for each actor. */
export function getVersionCommands(actors: readonly string[]) {
  return new Map(
    actors
      .filter((actor) => !WITHOUT_VERSION.includes(actor))
      .map((actor) => [actor, `${actor} ${COMMANDS[actor] ?? 'version'}`])
  );
}

export function getVersion(keyword: Keyword | undefined) {
  return getStrings(keyword).filter(Boolean).join(', ') || undefined;
}

/** The shared components that do not have the same version in all the actors. */
export function getMismatches(
  rows: readonly VersionRow[],
  keywords: Readonly<Record<string, Keyword | undefined>>
) {
  return SHARED.filter((component) => {
    const versions = rows
      .filter((row) => row.component === component)
      .map((row) => getVersion(keywords[row.keyword]))
      .filter((version) => version !== undefined);
    return new Set(versions).size > 1;
  });
}

/** The versions that are known, one per line, to paste them somewhere else. */
export function formatVersions(
  rows: readonly VersionRow[],
  keywords: Readonly<Record<string, Keyword | undefined>>,
  boson: string
) {
  const lines = rows.flatMap(({ actor, component, keyword }) => {
    const version = getVersion(keywords[keyword]);
    if (!version) return [];
    return `${component ? `${actor} (${component})` : actor}: ${version}`;
  });
  return [...(boson ? [`boson: ${boson}`] : []), ...lines].join('\n');
}
