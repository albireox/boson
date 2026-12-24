/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: files.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Keyword } from 'renderer/api';
import { getStrings } from 'renderer/keywords';

/**
 * The path of the last image of a camera, from `fliswarm.filename_bundle`, which has the
 * images of all the cameras in an exposure.
 */
export function getImagePath(bundle: Keyword | undefined, camera: string) {
  return getStrings(bundle).find((path) => path.includes(camera)) ?? null;
}

/** The name of a camera to show in the interface. For example, GFA2n for gfa2n. */
export function getCameraLabel(camera: string) {
  return camera.replace('gfa', 'GFA');
}

/** The path of the smaller version of an image, which is the one to show. */
export function getSnapshotPath(path: string) {
  return path.replace('.fits', '-snap.fits');
}
