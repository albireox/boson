/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: layout.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import apo from './layouts/APO.json';
import lco from './layouts/LCO.json';

// The coordinates are those of the wok, in mm: x increases to the right and y upwards
// when the robots are seen from above, as in the snapshots.

export interface PositionerLayout {
  id: number;
  hole: string;
  x: number;
  y: number;
  sextant: number;
  /** Whether it has an APOGEE fibre. All of them have a BOSS one. */
  apogee: boolean;
  /** In degrees. */
  alphaOffset: number;
  betaOffset: number;
}

export interface FiducialLayout {
  id: string;
  hole: string;
  x: number;
  y: number;
}

export interface GfaLayout {
  id: number;
  x: number;
  y: number;
}

/** Created by `scripts/create-fps-layouts.mjs`. */
export interface Layout {
  /** The version of `fps_calibrations`. */
  version: string;
  positioners: PositionerLayout[];
  fiducials: FiducialLayout[];
  gfas: GfaLayout[];
}

const LAYOUTS: Record<string, Layout | undefined> = { APO: apo, LCO: lco };

export function getLayout(observatory: string) {
  return LAYOUTS[observatory];
}

export const SEXTANTS = [1, 2, 3, 4, 5, 6] as const;

/** The direction of the centre of a sextant, and of its GFA, in degrees. */
export function getSextantAngle(sextant: number) {
  return 150 - 60 * (sextant - 1);
}

/** Distances from `defaults.py`, in coordio, and `robotGrid.py`, in kaiju. */
const ALPHA_LENGTH = 7.4;
/** Up to the centre of the round end of the arm. */
const BETA_LENGTH = 14.7;

export interface Point {
  x: number;
  y: number;
}

/** A point at some distance and angle, in degrees, from other. */
export function getPoint(from: Point, distance: number, angle: number): Point {
  const radians = (angle * Math.PI) / 180;
  return {
    x: from.x + distance * Math.cos(radians),
    y: from.y + distance * Math.sin(radians),
  };
}

/**
 * The ends of the arms. When alpha is zero that arm points down. See
 * `positionerToTangent` in `conv.cpp`, in kaiju, and the axes in `wokCoords.csv`.
 */
export function getArms(layout: PositionerLayout, alpha: number, beta: number) {
  const alphaAngle = alpha + layout.alphaOffset - 90;
  const betaAngle = alphaAngle + beta + layout.betaOffset;
  const elbow = getPoint(layout, ALPHA_LENGTH, alphaAngle);
  return { elbow, tip: getPoint(elbow, BETA_LENGTH, betaAngle) };
}
