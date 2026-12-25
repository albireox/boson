/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: environment.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// The temperatures, vacuum, and problems of the BOSS cameras and spectrograph.

import type { Keyword } from 'renderer/api';
import type { Severity } from 'renderer/components';
import { getNumber, getStrings } from 'renderer/keywords';

export const ENVIRONMENT_KEYWORDS = [
  'boss.SP1R0CCDTempRead',
  'boss.SP1R0CCDTempNom',
  'boss.SP1R0LN2TempRead',
  'boss.SP1RedIonPump',
  'boss.SP1B2CCDTempRead',
  'boss.SP1B2CCDTempNom',
  'boss.SP1B2LN2TempRead',
  'boss.SP1BlueIonPump',
  'boss.SP1SecondaryDewarPress',
  'boss.sp1Temp',
  'boss.sp1Humidity',
  'boss.camCheck',
] as const;

type Name = (typeof ENVIRONMENT_KEYWORDS)[number];
type Keywords = Record<Name, Keyword | undefined>;

export interface Reading {
  label: string;
  unit: string;
  /** For each camera, or only one if it is the same for both. */
  values: { text: string; severity: Severity; keyword?: Keyword }[];
}

/**
 * How important it is that a value is out of range. As in the alerts actor (`camCheck`
 * in `rules/dangerKey.py`), which has more levels.
 */
export function getProblemSeverity(name: string): Severity {
  return /CCDTemp|SecondaryDewarPress|NotTalking|DACS_SET|LN2Fill|(Exec|Phase)Boot/.test(
    name
  )
    ? 'error'
    : 'warning';
}

/** The names of what `camCheck` found out of range. Missing if it is not known. */
export function getProblems(keyword: Keyword | undefined) {
  if (!keyword) return undefined;
  return getStrings(keyword)
    .map((name) => name.trim())
    .filter((name) => name !== '' && name !== 'None');
}

export function getReadings(keywords: Keywords): Reading[] {
  const problems = getProblems(keywords['boss.camCheck']) ?? [];
  const read = (name: Name, decimals: number, index = 0) => {
    const keyword = keywords[name];
    const id = name.replace(/^boss\./, '');
    return {
      text: getNumber(keyword, index)?.toFixed(decimals) ?? '-',
      severity: problems.includes(id) ? getProblemSeverity(id) : 'normal',
      keyword,
    } as const;
  };

  return [
    {
      label: 'CCD temperature',
      unit: '°C',
      values: [
        read('boss.SP1R0CCDTempRead', 1),
        read('boss.SP1B2CCDTempRead', 1),
      ],
    },
    {
      label: 'Nominal',
      unit: '°C',
      values: [
        read('boss.SP1R0CCDTempNom', 1),
        read('boss.SP1B2CCDTempNom', 1),
      ],
    },
    {
      label: 'LN2 temperature',
      unit: 'K',
      values: [
        read('boss.SP1R0LN2TempRead', 1),
        read('boss.SP1B2LN2TempRead', 1),
      ],
    },
    {
      label: 'Ion pump',
      unit: 'log P',
      values: [read('boss.SP1RedIonPump', 2), read('boss.SP1BlueIonPump', 2)],
    },
    {
      label: 'LN2 pressure',
      unit: 'psi',
      values: [read('boss.SP1SecondaryDewarPress', 0)],
    },
    // The median of the sensors, and the humidity at the central optics.
    {
      label: 'Spectrograph',
      unit: '°C',
      values: [read('boss.sp1Temp', 1)],
    },
    {
      label: 'Humidity',
      unit: '%',
      values: [read('boss.sp1Humidity', 1, 1)],
    },
  ];
}
